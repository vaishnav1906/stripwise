import MiniSearch from "minisearch";
import type { Medicine } from "./types";

/** Everyday words people type that the official list spells differently. */
const QUERY_SYNONYMS: [RegExp, string][] = [
  [/\bacetaminophen\b/g, "paracetamol"],
  [/\bamoxycillin\b/g, "amoxicillin"],
  [/\bvit(?:amin)?\.?\s*d3?\b/g, "cholecalciferol"],
  [/\bvit(?:amin)?\.?\s*c\b/g, "ascorbic acid"],
  [/\bvit(?:amin)?\.?\s*b12\b/g, "cyanocobalamin"],
  [/\bpcm\b/g, "paracetamol"],
  [/\btabs?\b/g, "tablet"],
  [/\bcaps\b/g, "capsule"],
  [/\binj\b/g, "injection"],
];

/** "Paracetamol500MG tabs" -> "paracetamol 500 mg tablet" */
export function normaliseQuery(q: string): string {
  let s = q.toLowerCase().trim();
  for (const [re, to] of QUERY_SYNONYMS) s = s.replace(re, to);
  s = s.replace(/(\d)(?=[a-zµμ%])/g, "$1 ").replace(/([a-z])(?=\d)/g, "$1 ");
  return s.replace(/[^a-z0-9%µμ./ ]+/g, " ").replace(/\s+/g, " ").trim();
}

const FORM_OR_UNIT = /^(?:tablets?|capsules?|syrup|suspension|injection|infusion|drops?|cream|gel|ointment|lotion|solution|sachet|powder|granules|spray|oral|eye|ear|nasal|ophthalmic|opthalmic|otic|topical|vaginal|dental|paediatric|pediatric|kid|junior|strip|bottle|vial|mg|mcg|ml|gm|units?|forte|plus|sr|er|xr|dt|md)$/;

type Doc = { id: string; text: string };

export type SearchIndex = {
  search: (q: string, limit?: number) => Medicine[];
};

export function createSearch(catalog: Medicine[]): SearchIndex {
  const byId = new Map(catalog.map((m) => [m.id, m]));
  const docs: Doc[] = catalog.map((m) => ({
    id: m.id,
    text: normaliseQuery(`${m.name} ${m.parsed.components.map((c) => c.salt).join(" ")} ${m.group}`),
  }));
  const mini = new MiniSearch<Doc>({
    fields: ["text"],
    storeFields: [],
    // Short fragments must match whole words: "Pan 40" must not quietly become "Pantoprazole 40 mg".
    searchOptions: { prefix: (term) => term.length >= 4, fuzzy: (term) => (term.length > 4 ? 0.2 : false) },
  });
  mini.addAll(docs);

  return {
    search(q, limit = 40) {
      const query = normaliseQuery(q);
      if (query.length < 2) return [];
      let hits = mini.search(query, { combineWith: "AND" });
      if (hits.length === 0) {
        // be forgiving: any word, but only keep results that match the longest NAME word typed. A form or unit word
        // ("capsule", "syrup", "mg") or a single letter must never decide the answer: "Staace Capsule" is not any capsule.
        const nameWords = query.split(" ").filter((w) => w.length >= 4 && !FORM_OR_UNIT.test(w));
        if (nameWords.length === 0) return [];
        const longest = nameWords.sort((a, b) => b.length - a.length)[0];
        const fits = (t: string) => t.length >= 4 && !FORM_OR_UNIT.test(t) && (longest.startsWith(t) || t.startsWith(longest));
        hits = mini.search(query, { combineWith: "OR" }).filter((h) => (h.terms ?? []).some(fits));
        // A part-word that begins two different names is not an answer: "N Clomi 100" must not list clomipramine (an
        // antidepressant) beside clomiphene. Only whole-word matches of it stay.
        const expansions = new Set(hits.flatMap((h) => (h.terms ?? []).filter((t) => fits(t) && t !== longest && t.startsWith(longest))));
        if (expansions.size > 1) hits = hits.filter((h) => (h.terms ?? []).some((t) => t === longest || (t.length >= 4 && longest.startsWith(t))));
      }
      return hits.slice(0, limit).map((h) => byId.get(h.id as string)!).filter(Boolean);
    },
  };
}
