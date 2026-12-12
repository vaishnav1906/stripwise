// Turns the SKUs that passed the gate into small static files the app fetches on demand:
//   public/data/shards/<xx>.json   every product with the same canonical key, grouped (xx = last 2 key characters)
//   public/data/names/<ab>.json    brand and chain names, by their first two letters, for search-as-you-type
//   public/data/manifest.json      counts, sources and licence, and a digest the build guard checks
// Pure (no file access), so the tests can run it on fixtures.
import { canonicalDescriptor, shardOf } from "../../src/lib/canonical";
import { isNarrowTherapeuticIndex } from "../../src/lib/flags";
import { namePrefix, SHARD_VERSION, Src, type Manifest, type NameEntry, type NamesFile, type ShardFile, type ShardItem, type SourceCredit } from "../../src/lib/shardTypes";
import type { Quarantined, Sku } from "./types";

const MAX_NAME_FILE = 80 * 1024;

export type ShardBuild = { shards: Map<string, string>; names: Map<string, string>; manifest: Manifest };

/** FNV-1a 32-bit, hex: a cheap fingerprint to detect a changed or missing shard. */
export function fnv(text: string, h = 0x811c9dc5): number {
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
  return h >>> 0;
}

export function digestOf(shards: Map<string, string>): string {
  let h = 0x811c9dc5;
  for (const name of [...shards.keys()].sort()) h = fnv(`${name}\n${shards.get(name)}\n`, h);
  return h.toString(16).padStart(8, "0");
}

export const CURATED_SOURCE = "StripWise hand-checked brands";
const srcCode = (s: Sku["source"]): Src => (s === "pmbi" ? Src.Pmbi : s === "chain" ? Src.Chain : Src.Brand);

export function buildShards(skus: Sku[], quarantined: Quarantined[], credits: { pmbi: SourceCredit; brands: SourceCredit | null }): ShardBuild {
  // no quarantined row may ever reach a shard
  const bad = new Set(quarantined.map((q) => q.id));
  const leaked = skus.filter((s) => bad.has(s.id));
  if (leaked.length > 0) throw new Error(`${leaked.length} quarantined rows reached the shards, e.g. ${leaked[0].id}`);

  const files = new Map<string, ShardFile>();
  const names = new Map<string, NameEntry[]>();
  // exact duplicates (same group, name, pack and price) are listed once
  const seenRows = new Set<string>();
  for (const s of skus) {
    const dupKey = `${s.canonicalKey}|${s.name.toLowerCase()}|${s.unitSize.toLowerCase()}|${s.mrp}|${s.source}`;
    if (seenRows.has(dupKey)) continue;
    seenRows.add(dupKey);
    const descriptor = canonicalDescriptor(s.parsed);
    if (descriptor === null) throw new Error(`${s.id} has a key but no descriptor`);
    const file = files.get(shardOf(s.canonicalKey)) ?? { v: SHARD_VERSION, g: {} };
    files.set(shardOf(s.canonicalKey), file);
    const nti = s.parsed.components.some((c) => isNarrowTherapeuticIndex(c.salt)) ? 1 : 0;
    const group = (file.g[s.canonicalKey] ??= [descriptor, s.parsed.form, s.parsed.release, nti, []]);
    if (s.review) group[5] = s.review;
    const item: ShardItem = [s.id, srcCode(s.source), s.name, s.manufacturer ?? "", s.unitSize, s.unitCount, s.unitType, s.mrp, s.drugCode ?? 0, s.chain ?? ""];
    // hand-checked rows carry the month their price was checked, so it isn't shown as the older dataset's date
    if (s.sourceName === CURATED_SOURCE) item.push(s.sourceDate);
    group[4].push(item);

    if (s.source !== "pmbi") {
      const p = namePrefix(s.name);
      if (p) {
        const list = names.get(p) ?? [];
        list.push([s.name, s.id, shardOf(s.canonicalKey), s.unitSize, s.parsed.form, s.parsed.release]);
        names.set(p, list);
      }
    }
  }

  // stable output: groups and items in a fixed order, so an unchanged catalogue gives identical files
  const shards = new Map<string, string>();
  for (const name of [...files.keys()].sort()) {
    const f = files.get(name)!;
    const g: ShardFile["g"] = {};
    for (const key of Object.keys(f.g).sort()) {
      const [d, form, release, nti, items, review] = f.g[key];
      g[key] = review ? [d, form, release, nti, items.sort((a, b) => a[0].localeCompare(b[0])), review] : [d, form, release, nti, items.sort((a, b) => a[0].localeCompare(b[0]))];
    }
    shards.set(name, JSON.stringify({ v: SHARD_VERSION, g } satisfies ShardFile));
  }
  // big name files are split by one more letter, so a search never downloads more than ~80 KB of names
  const nameFiles = new Map<string, string>();
  const sortNames = (list: NameEntry[]) => list.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
  for (const p of [...names.keys()].sort()) {
    const list = sortNames(names.get(p)!);
    const text = JSON.stringify({ v: SHARD_VERSION, n: list } satisfies NamesFile);
    if (text.length <= MAX_NAME_FILE) {
      nameFiles.set(p, text);
      continue;
    }
    const parts = new Map<string, NameEntry[]>();
    for (const e of list) {
      const q = namePrefix(e[0], 3) ?? `${p}_`; // a name of exactly two letters
      parts.set(q, [...(parts.get(q) ?? []), e]);
    }
    nameFiles.set(p, JSON.stringify({ v: SHARD_VERSION, split: [...parts.keys()].sort() } satisfies NamesFile));
    for (const [q, part] of parts) nameFiles.set(q, JSON.stringify({ v: SHARD_VERSION, n: sortNames(part) } satisfies NamesFile));
  }

  const count = (src: Sku["source"]) => skus.filter((s) => s.source === src).length;
  const manifest: Manifest = {
    v: SHARD_VERSION,
    pmbi: credits.pmbi,
    brands: credits.brands,
    counts: {
      skus: skus.length,
      pmbi: count("pmbi"),
      brands: count("brand"),
      chains: count("chain"),
      groups: new Set(skus.map((s) => s.canonicalKey)).size,
      shards: shards.size,
      nameFiles: nameFiles.size,
    },
    digest: digestOf(shards),
    namePrefixes: [...names.keys()].sort(),
    quarantine: { rows: quarantined.length, leaked: 0 },
  };
  return { shards, names: nameFiles, manifest };
}
