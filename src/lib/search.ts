import MiniSearch from "minisearch";
import { editDistance } from "./stripText";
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

/** A strength typed after a name belongs to the ingredient that name is: "atorvastatin 10" is atorvastatin at 10,
 *  not any medicine with a 10 in it. `words` are the name words typed before the number, nearest first. */
type Binding = { words: string[]; value: number; unit: string | null };
const UNIT = /^(mg|mcg|g|gm|iu|ml|%)$/;

function strengthBindings(query: string): Binding[] {
  const words = query.split(" ");
  const out: Binding[] = [];
  const names: string[] = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (/^\d+(?:\.\d+)?$/.test(w)) {
      if (names.length === 0) continue;
      const next = words[i + 1] ?? "";
      const unit = UNIT.test(next) ? (next === "gm" ? "g" : next) : null;
      // grams are stored as mg
      out.push({ words: [...names].reverse(), value: unit === "g" ? Number(w) * 1000 : Number(w), unit: unit === "g" ? "mg" : unit });
    } else if (w.length >= 3 && !FORM_OR_UNIT.test(w) && !UNIT.test(w)) {
      names.push(w);
    }
  }
  return out;
}

/** Does the typed word name this ingredient exactly (whole or part word)? */
function namesSaltExactly(word: string, salt: string): boolean {
  return normaliseQuery(salt).split(" ").some((t) => t.startsWith(word) || (t.length >= 4 && word.startsWith(t)));
}
/** ... or only through a small typo in a long word ("paracetmol") */
function namesSaltLoosely(word: string, salt: string): boolean {
  return normaliseQuery(salt).split(" ").some((t) => word.length >= 6 && editDistance(t, word, 2) <= (word.length >= 9 ? 2 : 1));
}

type BindingMatch = { kind: "exact" | "loose" | "none"; fits: boolean };

/** How a medicine meets one typed strength: through the nearest word naming one of its ingredients (exactly, else
 *  through a typo), whose strength must be the one typed; when no word names an ingredient (a name word, a group
 *  word), any ingredient's strength will do. A combination's total also counts ("amoxicillin 625" = 500 + 125). */
function matchBinding(m: Medicine, b: Binding): BindingMatch {
  const same = (v: number, u: string) => Math.abs(v - b.value) < 1e-9 && (b.unit === null || b.unit === u || (b.unit === "%" && u.startsWith("%")));
  const comps = m.parsed.components;
  const unit0 = comps[0]?.strength?.unit;
  const total = m.parsed.total ?? (comps.length > 1 && comps.every((c) => c.strength && c.strength.unit === unit0)
    ? { value: comps.reduce((s, c) => s + (c.strength?.value ?? 0), 0), unit: unit0 ?? "" }
    : undefined);
  const totalFits = comps.length > 1 && total !== undefined && same(total.value, total.unit);
  for (const kind of ["exact", "loose"] as const) {
    for (const w of b.words) {
      const named = comps.filter((c) => (kind === "exact" ? namesSaltExactly(w, c.salt) : namesSaltLoosely(w, c.salt)));
      if (named.length > 0) return { kind, fits: named.some((c) => c.strength !== undefined && same(c.strength.value, c.strength.unit)) || totalFits };
    }
  }
  return { kind: "none", fits: comps.some((c) => c.strength !== undefined && same(c.strength.value, c.strength.unit)) || totalFits };
}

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
      let found = hits.map((h) => byId.get(h.id as string)!).filter(Boolean);
      const bindings = strengthBindings(query);
      if (bindings.length > 0) {
        // each typed strength must belong to the ingredient it was typed after; and an ingredient named exactly beats
        // one only a typo away ("amoxycillin 500" is never ampicillin 500)
        const matches = new Map(found.map((m) => [m, bindings.map((b) => matchBinding(m, b))]));
        const exactSomewhere = bindings.map((_, i) => found.some((m) => matches.get(m)![i].kind === "exact"));
        found = found.filter((m) => matches.get(m)!.every((r, i) => r.fits && !(r.kind === "loose" && exactSomewhere[i])));
        // one ingredient asked for: the plain medicine before combinations that contain it ("atorvastatin 10" ->
        // Atorvastatin Tablets IP 10mg before atorvastatin + ezetimibe)
        const asked = bindings.length;
        const extra = (m: Medicine) => Math.max(0, m.parsed.components.length - asked);
        found = found.map((m, i) => ({ m, i })).sort((a, b) => extra(a.m) - extra(b.m) || a.i - b.i).map((x) => x.m);
      }
      return found.slice(0, limit);
    },
  };
}
