// Decides what counts as "the same medicine". Only an EXACT match (same ingredients, strengths, form and release
// type) is ever offered as an equivalent. Everything else is shown separately and labelled as not interchangeable.
import { canonicalKey } from "./canonical";
import { formatStrength, sameStrength, sortedComponents } from "./normalise";
import type { Medicine, MatchLevel, Parsed, Strength } from "./types";

function saltKey(p: Parsed): string {
  return sortedComponents(p).map((c) => c.salt).join("|");
}

const sumMg = (list: (Strength | undefined)[]): number | null => {
  if (list.some((s) => !s || s.unit !== "mg" || s.per)) return null;
  return list.reduce((a, s) => a + (s as Strength).value, 0);
};

/** How closely does `b` match `a`? null when they don't even share the same ingredients. */
export function compare(a: Parsed, b: Parsed): MatchLevel | null {
  if (saltKey(a) !== saltKey(b)) return null;
  // same form, release type and stated route (eye drops are never "the same" as ear drops)
  const sameKind = a.form === b.form && a.release === b.release && (a.route ?? null) === (b.route ?? null);
  const ca = sortedComponents(a);
  const cb = sortedComponents(b);

  if (sameKind) {
    const aAll = ca.every((c) => c.strength);
    const bAll = cb.every((c) => c.strength);
    if (aAll && bAll && ca.every((c, i) => sameStrength(c.strength, cb[i].strength))) return "exact";
    if (!aAll && !bAll && a.total && b.total && sameStrength(a.total, b.total)) return "exact";
    // one side lists each part, the other only the combined strength: close, but worth double-checking
    if (ca.length > 1) {
      const sa = aAll ? sumMg(ca.map((c) => c.strength)) : (a.total?.unit === "mg" && !a.total.per ? a.total.value : null);
      const sb = bAll ? sumMg(cb.map((c) => c.strength)) : (b.total?.unit === "mg" && !b.total.per ? b.total.value : null);
      if (sa !== null && sb !== null && sa === sb && (aAll !== bAll)) return "probable";
    }
  }
  return "similar";
}

export type Matches = { exact: Medicine[]; probable: Medicine[]; similar: Medicine[] };

const indexCache = new WeakMap<Medicine[], Map<string, Medicine[]>>();

function bySalts(catalog: Medicine[]): Map<string, Medicine[]> {
  let index = indexCache.get(catalog);
  if (!index) {
    index = new Map();
    for (const m of catalog) {
      const key = saltKey(m.parsed);
      const list = index.get(key);
      if (list) list.push(m);
      else index.set(key, [m]);
    }
    indexCache.set(catalog, index);
  }
  return index;
}

/**
 * Everything in the catalogue that shares the ingredients of `target`, sorted into match levels.
 * "exact" comes ONLY from an identical canonical key, so a medicine without a readable strength is never exact.
 */
export function findMatches(target: Parsed, catalog: Medicine[], excludeId?: string): Matches {
  const out: Matches = { exact: [], probable: [], similar: [] };
  const key = canonicalKey(target);
  for (const m of bySalts(catalog).get(saltKey(target)) ?? []) {
    if (m.id === excludeId) continue;
    if (key !== null && m.canonicalKey === key) {
      out.exact.push(m);
      continue;
    }
    const level = compare(target, m.parsed);
    // compare() and the key agree (a test checks every pair in the official list); if they ever didn't, be safe
    if (level === "exact") out.similar.push(m);
    else if (level) out[level].push(m);
  }
  const cheapest = (a: Medicine, b: Medicine) => (a.perUnit ?? Infinity) - (b.perUnit ?? Infinity);
  out.exact.sort(cheapest);
  out.probable.sort(cheapest);
  out.similar.sort((a, b) => formatStrengthList(a).localeCompare(formatStrengthList(b), undefined, { numeric: true }));
  return out;
}

export function formatStrengthList(m: Medicine): string {
  return m.parsed.components.map((c) => (c.strength ? formatStrength(c.strength) : "")).join(" + ");
}
