// Turns the SKUs that passed the gate into small static files the app fetches on demand:
//   public/data/shards/<xx>.json   every product with the same canonical key, grouped (xx = last 2 key characters)
//   public/data/names/<ab>.json    brand and chain names, by their first two letters, for search-as-you-type
//   public/data/manifest.json      counts, sources and licence, and a digest the build guard checks
// Pure (no file access), so the tests can run it on fixtures.
import { releaseLabel } from "../../src/lib/releaseLabel";
import { withoutCopies } from "../../src/lib/brandKey";
import { canonicalDescriptor, shardOf } from "../../src/lib/canonical";
import { isNarrowTherapeuticIndex } from "../../src/lib/flags";
import { FIRST_LETTER_MIN } from "../../src/lib/searchIntent";
import { namePrefix, SHARD_VERSION, Src, type Manifest, type NameEntry, type NamesFile, type TypoIndexFile, typoIndexKey, type TailIndexFile, tailIndexKey, type ShardFile, type ShardItem, type SourceCredit } from "../../src/lib/shardTypes";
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

  // a brand name used for different medicines (different first ingredient) by different makers
  const firstByName = new Map<string, Set<string>>();
  for (const s of skus) {
    const n = s.name.toLowerCase().trim();
    const set = firstByName.get(n) ?? new Set<string>();
    set.add([...s.parsed.components].sort((a, b) => a.salt.localeCompare(b.salt))[0]?.salt ?? "");
    firstByName.set(n, set);
  }
  const sharedName = new Set([...firstByName].filter(([, v]) => v.size > 1).map(([k]) => k));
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
        const entry: NameEntry = [s.name, s.id, shardOf(s.canonicalKey), s.unitSize, s.parsed.form, s.parsed.release];
        if (sharedName.has(s.name.toLowerCase().trim())) entry.push(s.manufacturer ?? "");
        list.push(entry);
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

  // The typo index: for each first letter, every brand name's first word and the name file it is in. A typo search
  // ("Relide", "Mnoz") reads this one small file, finds the words one letter away, and fetches only their files.
  const typo = new Map<string, Map<string, Set<string>>>();
  for (const [key, text] of nameFiles) {
    const file = JSON.parse(text) as NamesFile;
    if (!("n" in file)) continue;
    for (const e of file.n) {
      const word = e[0].toLowerCase().split(/[^a-z0-9]+/).find(Boolean) ?? "";
      if (word.length < 3) continue;
      const byWord = typo.get(word[0]) ?? new Map<string, Set<string>>();
      byWord.set(word, (byWord.get(word) ?? new Set()).add(key));
      typo.set(word[0], byWord);
    }
  }
  for (const [letter, byWord] of typo) {
    const w: Record<string, string | string[]> = {};
    for (const word of [...byWord.keys()].sort()) {
      const files = [...byWord.get(word)!].sort();
      w[word] = files.length === 1 ? files[0] : files;
    }
    nameFiles.set(typoIndexKey(letter), JSON.stringify({ v: SHARD_VERSION, w } satisfies TypoIndexFile));
  }

  // The tail index: the same words without their first letter, filed by the tail's first two letters. A slip in the
  // first letter ("Kolmark", "olmark", "xOlmark", "lOmark") looks up a tail or two here instead of reading every
  // letter's typo index. Words of 4+ letters (a 5-letter typed word may be missing its first letter).
  const tails = new Map<string, Map<string, Record<string, string | string[]>>>();
  for (const [letter, byWord] of typo) {
    for (const [word, set] of byWord) {
      if (word.length < FIRST_LETTER_MIN - 1) continue;
      const tail = word.slice(1);
      const key = tailIndexKey(tail);
      const byTail = tails.get(key) ?? new Map<string, Record<string, string | string[]>>();
      const files = [...set].sort();
      byTail.set(tail, { ...(byTail.get(tail) ?? {}), [letter]: files.length === 1 ? files[0] : files });
      tails.set(key, byTail);
    }
  }
  for (const [key, byTail] of tails) {
    const w: Record<string, Record<string, string | string[]>> = {};
    for (const tail of [...byTail.keys()].sort()) {
      const entry = byTail.get(tail)!;
      w[tail] = Object.fromEntries(Object.keys(entry).sort().map((k) => [k, entry[k]]));
    }
    nameFiles.set(key, JSON.stringify({ v: SHARD_VERSION, w } satisfies TailIndexFile));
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

/**
 * For each official Jan Aushadhi generic, how many brands have exactly its composition (same group), so a search for
 * an ingredient can say "511 brands with exactly this composition" without loading every group. Groups under review
 * are not compared, so they count nothing. For modified release only brands with the generic's own release label count,
 * as on the comparison page (SR is not listed as the same as XL: batch 4A, src/lib/releaseLabel.ts).
 */
export function genericBrandCounts(shards: Map<string, string>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const text of shards.values()) {
    const file = JSON.parse(text) as ShardFile;
    for (const group of Object.values(file.g)) {
      if (group[5]) continue;
      const items = group[4];
      const brands = withoutCopies(items.filter((it) => it[0].startsWith("br-")).map(([, , name, manufacturer, unitSize, , , mrp]) => ({ name, manufacturer, unitSize, mrp })));
      for (const it of items) {
        if (!it[0].startsWith("ja-")) continue;
        const n = group[2] === "sustained" ? brands.filter((b) => releaseLabel(b.name) === releaseLabel(it[2])).length : brands.length;
        if (n > 0) out[it[0]] = n;
      }
    }
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
}
