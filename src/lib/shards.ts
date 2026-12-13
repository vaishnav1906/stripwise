// Loads the on-demand data files from /data/. Each file is fetched once and remembered, and the service worker
// keeps them for offline use. Nothing here is personal: the files are the same for everyone.
import { isNearMiss, isSwap } from "./searchIntent";
import { editDistance } from "./stripText";
import { shardOf } from "./canonical";
import type { Form, Release } from "./types";
import { nameFile, namePrefix, SHARD_VERSION, toProduct, type Manifest, type NameEntry, type NamesFile, type TypoIndexFile, typoIndexKey, type Product, type ProductGroup, type ShardFile } from "./shardTypes";

export type FetchJson = (path: string) => Promise<unknown>;

const defaultFetch: FetchJson = async (path) => {
  const res = await fetch(path);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Couldn't load ${path} (${res.status})`);
  return res.json();
};

export type NameHit = { name: string; id: string; shard: string; pack: string; form: Form; release: Release; sharedBy?: string };

/** A data source: real files in the app, an in-memory map in the tests. */
export function createShardReader(fetchJson: FetchJson = defaultFetch, base = "/data") {
  const cache = new Map<string, Promise<unknown>>();
  const load = <T>(path: string): Promise<T | null> => {
    let p = cache.get(path);
    if (!p) {
      p = fetchJson(`${base}/${path}`).catch((err) => {
        cache.delete(path); // a failed load can be retried
        throw err;
      });
      cache.set(path, p);
    }
    return p as Promise<T | null>;
  };

  async function shard(name: string): Promise<ShardFile | null> {
    if (!/^[0-9a-z]{2}$/.test(name)) return null;
    const file = await load<ShardFile>(`shards/${name}.json`);
    if (file && file.v !== SHARD_VERSION) throw new Error("The medicine data was updated. Please reload the page.");
    return file;
  }

  /** Every product with exactly this canonical key, or null when the catalogue has none. */
  async function group(key: string): Promise<ProductGroup | null> {
    const file = await shard(shardOf(key));
    const g = file?.g[key];
    if (!g) return null;
    const [descriptor, form, release, nti, items, review] = g;
    return { key, descriptor, form, release, nti: nti === 1, products: items.map(toProduct), ...(review ? { review } : {}) };
  }

  /** The product with this id, and its group: the name index says which shard to look in. */
  async function product(id: string, shardName: string): Promise<{ product: Product; group: ProductGroup } | null> {
    const file = await shard(shardName);
    if (!file) return null;
    for (const key of Object.keys(file.g)) {
      const item = file.g[key][4].find((i) => i[0] === id);
      if (item) {
        const grp = await group(key);
        return grp ? { product: toProduct(item), group: grp } : null;
      }
    }
    return null;
  }

  const manifest = () => load<Manifest>("manifest.json");

  async function namesFor(query: string): Promise<NameEntry[]> {
    const two = namePrefix(query);
    if (!two) return [];
    // the manifest lists the files that exist: no request for a prefix no brand starts with
    const m = await manifest().catch(() => null);
    if (m?.namePrefixes && !m.namePrefixes.includes(two)) return [];
    const file = await load<NamesFile>(`names/${nameFile(two)}`);
    if (!file) return [];
    if ("n" in file) return file.n;
    // a big file is split by one more letter
    const three = namePrefix(query, 3);
    if (!three || !file.split.includes(three)) return three ? [] : [];
    const part = await load<NamesFile>(`names/${nameFile(three)}`);
    return part && "n" in part ? part.n : [];
  }

  /**
   * Every name a one-letter slip in the first word could have come from. The letter's typo index lists each brand's
   * first word and the name file it is in: words one letter away from the typed one (a letter missing, added,
   * changed or two swapped, anywhere, including the second letter) give the few files to fetch, all at once.
   * A slip in the FIRST letter is not searched (a known limit).
   */
  async function nearCandidates(query: string): Promise<NameEntry[]> {
    const word = query.toLowerCase().split(/[^a-z0-9]+/).find(Boolean) ?? "";
    if (word.length < 4) return [];
    const index = await load<TypoIndexFile>(`names/${nameFile(typoIndexKey(word[0]))}`).catch(() => null);
    if (!index) return [];
    const files = new Set<string>();
    for (const [w, f] of Object.entries(index.w)) {
      if (w === word || Math.abs(w.length - word.length) > 1) continue;
      if (editDistance(w, word, 1) > 1 && !isSwap(w, word)) continue;
      for (const k of Array.isArray(f) ? f : [f]) files.add(k);
      if (files.size >= 8) break;
    }
    const parts = await Promise.all([...files].map((f) => load<NamesFile>(`names/${nameFile(f)}`).catch(() => null)));
    return parts.flatMap((f) => (f && "n" in f ? f.n : []));
  }

  /**
   * Brand and chain names starting with what was typed ("dolo 6" finds "Dolo 650 Tablet").
   * Matching ignores case, spaces and punctuation, so "pan40" finds "Pan 40".
   */
  async function searchNames(query: string, limit = 20): Promise<NameHit[]> {
    const q = query.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (q.length < 2) return [];
    const entries = await namesFor(query);
    const hits: NameHit[] = [];
    for (const [name, id, shardName, pack, form, release, maker] of entries) {
      if (name.toLowerCase().replace(/[^a-z0-9]/g, "").startsWith(q)) {
        hits.push({ name, id, shard: shardName, pack, form, release, ...(maker !== undefined ? { sharedBy: maker } : {}) });
        if (hits.length >= limit) break;
      }
    }
    return hits;
  }

  /** Names one letter away from the first word typed ("Relide" -> "Relidep"), for "Did you mean…?" only. Searches the
   *  same name file, so a slip in the first two letters isn't found (a known limit). */
  async function nearNames(query: string, limit = 10): Promise<NameHit[]> {
    const entries = await nearCandidates(query);
    const hits: NameHit[] = [];
    for (const [name, id, shardName, pack, form, release, maker] of entries) {
      if (isNearMiss(name, query)) hits.push({ name, id, shard: shardName, pack, form, release, ...(maker !== undefined ? { sharedBy: maker } : {}) });
    }
    // the closest first: names that also contain the other words typed ("Cpon Syrup" -> "Cypon Syrup")
    const rest = query.toLowerCase().split(/[^a-z0-9.]+/).filter(Boolean).slice(1);
    const score = (h: NameHit) => {
      const words = h.name.toLowerCase().split(/[^a-z0-9.]+/);
      return rest.filter((w) => words.some((x) => x === w || (w.length >= 3 && x.startsWith(w)))).length;
    };
    return hits.map((h, i) => ({ h, s: score(h), i })).sort((a, b) => b.s - a.s || a.i - b.i).slice(0, limit).map((x) => x.h);
  }


  /** True when some brand's first word is exactly this word (from the letter's typo index) */
  async function isBrandWord(word: string): Promise<boolean> {
    const w = word.toLowerCase();
    if (w.length < 3) return false;
    const index = await load<TypoIndexFile>(`names/${nameFile(typoIndexKey(w[0]))}`).catch(() => null);
    return !!index && Object.prototype.hasOwnProperty.call(index.w, w);
  }

  return { shard, group, product, searchNames, nearNames, manifest, isBrandWord };
}

export type ShardReader = ReturnType<typeof createShardReader>;

/** The app's shared reader. */
export const shards = createShardReader();
