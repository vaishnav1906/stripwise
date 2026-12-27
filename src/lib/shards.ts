// Loads the on-demand data files from /data/. Each file is fetched once and remembered, and the service worker
// keeps them for offline use. Nothing here is personal: the files are the same for everyone.
import { FIRST_LETTER_MIN, LONG_WORD, nearDistance, slipDistance } from "./searchIntent";
import { shardOf } from "./canonical";
import type { Form, Release } from "./types";
import { nameFile, namePrefix, SHARD_VERSION, toProduct, type Manifest, type MovedFile, type NameEntry, type NamesFile, type TypoIndexFile, typoIndexKey, type TailIndexFile, tailIndexKey, type Product, type ProductGroup, type ShardFile } from "./shardTypes";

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
  async function productIn(id: string, shardName: string): Promise<{ product: Product; group: ProductGroup } | null> {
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

  const movedFile = () => load<MovedFile>("moved.json").catch(() => null);
  const entry = (o: Record<string, string> | undefined, id: string): string | null => (o && Object.prototype.hasOwnProperty.call(o, id) ? o[id] : null);

  /** As productIn; an older link or saved list may name the file the product was in before the data was rebuilt. */
  async function product(id: string, shardName: string): Promise<{ product: Product; group: ProductGroup } | null> {
    const found = await productIn(id, shardName);
    if (found) return found;
    const now = entry((await movedFile())?.moved, id);
    return now && now !== shardName ? productIn(id, now) : null;
  }

  /** The name of a product that is on hold (kept out of the app until a question about it is settled), or null */
  const heldName = async (id: string): Promise<string | null> => entry((await movedFile())?.held, id);

  /** Products on hold whose name starts with what was typed: a search for one says so */
  async function heldNames(query: string): Promise<string[]> {
    const q = query.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (q.length < 4) return [];
    return [...new Set(Object.values((await movedFile())?.held ?? {}))].filter((n) => n.toLowerCase().replace(/[^a-z0-9]/g, "").startsWith(q)).sort();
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
   * Every name a slip in the first word could have come from, read from a few small index files and then only the
   * name files those words are in:
   *  - one letter missing, added, changed or two swapped after the first letter: the typed letter's typo index;
   *  - in words of 8+ letters, two such slips (used only when one-slip words are few);
   *  - in words of 5+ letters, a slip in the FIRST letter (wrong, missing, extra, or the first two swapped), from the
   *    tail index (the word without its first letter), a few small files.
   */
  async function nearCandidates(query: string): Promise<NameEntry[]> {
    const word = query.toLowerCase().split(/[^a-z0-9]+/).find(Boolean) ?? "";
    if (word.length < 4) return [];
    const own = <T,>(o: Record<string, T> | undefined, k: string): T | undefined => (o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
    // each kind of slip gets its own budget of name files, so one cannot crowd out another
    const files = new Set<string>();
    let budget = 0;
    const add = (f: string | string[] | undefined) => {
      for (const k of f === undefined ? [] : Array.isArray(f) ? f : [f]) if (!files.has(k) && budget > 0) { files.add(k); budget--; }
    };
    const firstLetter = word.length >= FIRST_LETTER_MIN;
    // the tails a slip in the first letter leaves: the word as typed if its first letter is missing ("olmark"), the
    // rest after a wrong first letter ("Kolmark" -> "olmark"), after an extra one ("xOlmark" -> "lmark", first "o"),
    // and with the first two swapped ("lOmark" -> "lmark", first "o")
    const tailLookups: [string, string | null, string | null][] = firstLetter
      ? [
          [word, null, null], // any first letter
          [word.slice(1), null, word[0]], // any first letter but the one typed
          [word.slice(2), word[1], null],
          [word[0] + word.slice(2), word[1], null],
        ]
      : [];
    const tailFiles = [...new Set(tailLookups.map(([t]) => tailIndexKey(t)))];
    const [index, ...tailIndexes] = await Promise.all([
      load<TypoIndexFile>(`names/${nameFile(typoIndexKey(word[0]))}`).catch(() => null),
      ...tailFiles.map((k) => load<TailIndexFile>(`names/${nameFile(k)}`).catch(() => null)),
    ]);
    const tailIndex = new Map(tailFiles.map((k, i) => [k, tailIndexes[i]]));
    if (index) {
      budget = 14;
      const long = word.length >= LONG_WORD;
      let one = 0;
      const two: (string | string[])[] = [];
      for (const [w, f] of Object.entries(index.w)) {
        if (w === word || Math.abs(w.length - word.length) > (long ? 2 : 1)) continue;
        const d = slipDistance(w, word);
        if (d === 1) {
          if (one++ < 12) add(f);
        } else if (d === 2 && long) two.push(f);
      }
      budget = 4;
      if (one < 3) for (const f of two.slice(0, 6)) add(f);
    }
    budget = 6;
    for (const [tail, only, not] of tailLookups) {
      const byLetter = own(tailIndex.get(tailIndexKey(tail))?.w, tail) ?? {};
      for (const [letter, f] of Object.entries(byLetter)) if ((only === null || letter === only) && letter !== not) add(f);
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
    const dist = new Map<NameHit, number>();
    const seen = new Set<string>();
    for (const [name, id, shardName, pack, form, release, maker] of entries) {
      const d = nearDistance(name, query);
      if (d === null || seen.has(id)) continue;
      seen.add(id);
      const hit: NameHit = { name, id, shard: shardName, pack, form, release, ...(maker !== undefined ? { sharedBy: maker } : {}) };
      hits.push(hit);
      // one slip before two; among equals, a slip in the first letter after one later in the word (people rarely
      // miss the first letter), unless the name also has the other words typed (see the ranking below)
      const typed = query.toLowerCase().split(/[^a-z0-9]+/).find(Boolean) ?? "";
      dist.set(hit, d * 2 + (name.toLowerCase()[0] === typed[0] ? 0 : 1));
    }
    // the closest first: names that also contain the other words typed ("Cpon Syrup" -> "Cypon Syrup")
    const rest = query.toLowerCase().split(/[^a-z0-9.]+/).filter(Boolean).slice(1);
    const score = (h: NameHit) => {
      const words = h.name.toLowerCase().split(/[^a-z0-9.]+/);
      return rest.filter((w) => words.some((x) => x === w || (w.length >= 3 && x.startsWith(w)))).length;
    };
    // number of slips first, then how many of the other words typed the name has ("alpol 650": "Calpol 650mg" before
    // "Albol 400mg"), then a first-letter slip after the others
    const ranked = hits
      .map((h, i) => ({ h, d: dist.get(h)!, s: score(h), i }))
      .sort((a, b) => (a.d >> 1) - (b.d >> 1) || b.s - a.s || (a.d & 1) - (b.d & 1) || a.i - b.i);
    // one product per name first, then the rest: ten products of one lookalike must not hide the name that was meant
    const word = (h: NameHit) => h.name.toLowerCase().split(/[^a-z0-9]+/).find(Boolean) ?? "";
    const firstOfWord = new Set<string>();
    const lead: NameHit[] = [];
    const tail: NameHit[] = [];
    for (const { h } of ranked) (firstOfWord.has(word(h)) ? tail : (firstOfWord.add(word(h)), lead)).push(h);
    return [...lead, ...tail].slice(0, limit);
  }


  /** True when some brand's first word is exactly this word (from the letter's typo index) */
  async function isBrandWord(word: string): Promise<boolean> {
    const w = word.toLowerCase();
    if (w.length < 3) return false;
    const index = await load<TypoIndexFile>(`names/${nameFile(typoIndexKey(w[0]))}`).catch(() => null);
    return !!index && Object.prototype.hasOwnProperty.call(index.w, w);
  }

  /** Official generic id -> how many brands have exactly its composition (absent: none, or not compared) */
  const genericBrands = () => load<{ v: number; c: Record<string, number> }>("generic-brands.json").then((f) => f?.c ?? {});

  return { shard, group, product, heldName, heldNames, searchNames, nearNames, manifest, isBrandWord, genericBrands };
}

export type ShardReader = ReturnType<typeof createShardReader>;

/** The app's shared reader. */
export const shards = createShardReader();
