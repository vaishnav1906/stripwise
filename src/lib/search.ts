import MiniSearch from "minisearch";
import { editDistance } from "./stripText";
import type { Form, Medicine, Release } from "./types";
import { isOptionalSaltWord, massInMg, otherMassUnits } from "./normalise";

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
  [/\bsyp\b/g, "syrup"],
  [/\bsusp\b/g, "suspension"],
  [/\boint\b/g, "ointment"],
  // labels say "potassium clavulanate" or "clavulanic acid" for the same ingredient
  [/\bclavulanic acid\b/g, "clavulanate"],
  [/(?<=\d\s*)(?:µg|μg|ug|micrograms?)(?![a-z])/g, "mcg"],
  [/(?<=\d\s*)milligrams?(?![a-z])/g, "mg"],
];

/** "Paracetamol500MG tabs" -> "paracetamol 500 mg tablet" */
export function normaliseQuery(q: string): string {
  let s = q.toLowerCase().trim();
  for (const [re, to] of QUERY_SYNONYMS) s = s.replace(re, to);
  s = s.replace(/(\d)(?=[a-zµμ%])/g, "$1 ").replace(/([a-z])(?=\d)/g, "$1 ");
  return s.replace(/[^a-z0-9%µμ./ ]+/g, " ").replace(/\s+/g, " ").trim();
}

const FORM_OR_UNIT = /^(?:tablets?|capsules?|syrup|suspension|injection|infusion|drops?|cream|gel|ointment|lotion|solution|sachet|powder|granules|spray|inhalers?|rotacaps?|respules?|oral|eye|ear|nasal|ophthalmic|opthalmic|otic|topical|vaginal|dental|paediatric|pediatric|kid|junior|strip|bottle|vial|mg|mcg|ml|gm|units?|forte|plus|sr|er|xr|dt|md)$/;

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
  // with a unit typed, 0.05 mg is 50 mcg, as everywhere else in the app; with none, the number as the name prints it
  const typedMg = b.unit === null ? null : massInMg(b.value, b.unit);
  const same = (v: number, u: string) =>
    typedMg !== null ? massInMg(v, u) === typedMg : Math.abs(v - b.value) < 1e-9 && (b.unit === null || b.unit === u || (b.unit === "%" && u.startsWith("%")));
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
  /** When the results came only through a small typo ("paracetmol"), the query as the results spell it
   *  ("paracetamol"); otherwise null */
  correction: (q: string) => string | null;
  /** The official list has no product with only the ingredient(s) typed: every result is a combination that contains
   *  them ("diclofenac potassium 50"). The page says so instead of showing combinations silently. */
  combinationsOnly: (q: string) => boolean;
};

/** "syrup" also means a suspension or any other medicine taken by mouth as a liquid: people say syrup for all of them */
const ORAL_LIQUID_WORD = /^(syrups?|suspensions?|liquids?)$/;
const ORAL_LIQUID = new Set<Form>(["syrup", "suspension", "solution", "liquid", "emulsion", "drops"]);
const takenByMouthAsLiquid = (m: Medicine) =>
  ORAL_LIQUID.has(m.parsed.form) && (m.parsed.route === undefined || m.parsed.route === "oral") && !/\b(eye|ear|nasal|nose|ophthalmic|otic|topical|mouthwash|gargle)\b/i.test(m.name);

/** Release abbreviations typed with a name ("metformin 500 sr"): the official names spell them out in many ways
 *  ("prolonged release", "extended-release"), so they select the release type instead of matching words */
const RELEASE_WORDS: Record<string, Release> = {
  sr: "sustained", er: "sustained", xr: "sustained", cr: "sustained", pr: "sustained", xl: "sustained",
  dr: "delayed", ec: "delayed", dt: "dispersible", md: "dissolving", odt: "dissolving",
};
const FORM_WORD = /^(tablets?|capsules?|syrups?|suspensions?|solutions?|injections?|infusions?|ointments?|creams?|gels?|lotions?|drops?|powders?|sachets?|granules?|inhalers?|suppository|suppositories|lozenges?|sprays?|shampoo|mouthwash|patch|liquid|eye|ear|nasal|vial)$/;
/** With no form typed: tablets and capsules first, then other medicines by mouth, then the skin, eyes and the rest,
 *  injections last ("pantoprazole" is a tablet before it is an injection) */
const FORM_RANK: Partial<Record<Form, number>> = {
  tablet: 0, capsule: 0,
  syrup: 1, suspension: 1, solution: 1, granules: 1, sachet: 1, powder: 1, liquid: 1, emulsion: 1, lozenge: 1,
  injection: 3, infusion: 3,
};
const formRank = (m: Medicine) => FORM_RANK[m.parsed.form] ?? 2;

export function createSearch(catalog: Medicine[]): SearchIndex {
  const byId = new Map(catalog.map((m) => [m.id, m]));
  const docs: Doc[] = catalog.map((m) => ({
    id: m.id,
    text: normaliseQuery(`${m.name} ${m.parsed.components.map((c) => c.salt).join(" ")} ${m.group}${m.parsed.form === "inhaler" ? " inhaler" : ""}`), // "Salbutamol Inhalation IP" is an inhaler
  }));
  const mini = new MiniSearch<Doc>({
    fields: ["text"],
    storeFields: [],
    // Short fragments must match whole words: "Pan 40" must not quietly become "Pantoprazole 40 mg".
    searchOptions: { prefix: (term) => term.length >= 4, fuzzy: (term) => (term.length > 4 ? 0.2 : false) },
  });
  mini.addAll(docs);

  /** "vit b12", "vitamin b12", "b12": vitamin B12 is sold as methylcobalamin (most often) and as cyanocobalamin */
  const B12 = /\b(?:vit(?:amin)?\.?\s*)?b\s*12\b/i;

  function searchOne(q: string, limit: number): Medicine[] {
    return searchDetailed(q, limit).found;
  }

  function searchDetailed(q: string, limit: number): { found: Medicine[]; ingredientWords: string[] } {
      const all = normaliseQuery(q);
      // release abbreviations select the release type; they are not words to match
      const wantRelease = all.split(" ").map((w) => RELEASE_WORDS[w]).find(Boolean) ?? null;
      const typed = all.split(" ").filter((w) => !RELEASE_WORDS[w]);
      // a salt word that doesn't change the medicine is optional: "amlodipine besilate 5" also finds Amlodipine Tablets
      // IP 5mg, whose name leaves the salt out (products that name it still come first)
      const saltWords = typed.filter((w, i) => i > 0 && isOptionalSaltWord(typed[i - 1], w));
      // "syrup" asks for a medicine taken by mouth as a liquid: suspensions and oral drops too
      const liquidWords = typed.filter((w) => ORAL_LIQUID_WORD.test(w));
      const wantLiquid = liquidWords.length > 0 && typed.some((w) => w.length >= 3 && !ORAL_LIQUID_WORD.test(w) && !FORM_OR_UNIT.test(w) && !/^\d/.test(w));
      const query = typed.filter((w) => !saltWords.includes(w) && !(wantLiquid && liquidWords.includes(w))).join(" ");
      if (query.length < 2) return { found: [], ingredientWords: [] };
      let hits = mini.search(query, { combineWith: "AND" });
      // names that print the same strength in the other unit ("0.05 mg" and "50 mcg") are answers too
      for (const inOther of otherMassUnits(query)) {
        const seen = new Set(hits.map((h) => h.id));
        hits = [...hits, ...mini.search(inOther, { combineWith: "AND" }).filter((h) => !seen.has(h.id))];
      }
      if (hits.length === 0) {
        // be forgiving: any word, but only keep results that match the longest NAME word typed. A form or unit word
        // ("capsule", "syrup", "mg") or a single letter must never decide the answer: "Staace Capsule" is not any capsule.
        const nameWords = query.split(" ").filter((w) => w.length >= 4 && !FORM_OR_UNIT.test(w));
        if (nameWords.length === 0) return { found: [], ingredientWords: [] };
        const longest = nameWords.sort((a, b) => b.length - a.length)[0];
        const fits = (t: string) => t.length >= 4 && !FORM_OR_UNIT.test(t) && (longest.startsWith(t) || t.startsWith(longest));
        hits = mini.search(query, { combineWith: "OR" }).filter((h) => (h.terms ?? []).some(fits));
        // A part-word that begins two different names is not an answer: "N Clomi 100" must not list clomipramine (an
        // antidepressant) beside clomiphene. Only whole-word matches of it stay.
        const expansions = new Set(hits.flatMap((h) => (h.terms ?? []).filter((t) => fits(t) && t !== longest && t.startsWith(longest))));
        if (expansions.size > 1) hits = hits.filter((h) => (h.terms ?? []).some((t) => t === longest || (t.length >= 4 && longest.startsWith(t))));
      }
      let found = hits.map((h) => byId.get(h.id as string)!).filter(Boolean);
      if (wantRelease) found = found.filter((m) => m.parsed.release === wantRelease);
      if (wantLiquid) found = found.filter(takenByMouthAsLiquid);
      const bindings = strengthBindings(query);
      if (bindings.length > 0) {
        // each typed strength must belong to the ingredient it was typed after; and an ingredient named exactly beats
        // one only a typo away ("amoxycillin 500" is never ampicillin 500)
        const matches = new Map(found.map((m) => [m, bindings.map((b) => matchBinding(m, b))]));
        const exactSomewhere = bindings.map((_, i) => found.some((m) => matches.get(m)![i].kind === "exact"));
        found = found.filter((m) => matches.get(m)!.every((r, i) => r.fits && !(r.kind === "loose" && exactSomewhere[i])));
      }
      // The order: the medicine asked for before combinations that contain it ("atorvastatin 10" -> Atorvastatin
      // Tablets IP 10mg before atorvastatin + ezetimibe), and, when no form was typed, tablets before injections.
      const words = query.split(" ");
      const ingredientWords = words.filter((w) => w.length >= 3 && !/^\d/.test(w) && !FORM_OR_UNIT.test(w) && !UNIT.test(w) && found.some((m) => m.parsed.components.some((c) => namesSaltExactly(w, c.salt))));
      // an ingredient typed exactly is never answered with a lookalike one ("pantoprazole" is not lansoprazole): when
      // some results name it exactly, results that don't (by an ingredient or a word of their name) are dropped
      for (const w of new Set(ingredientWords)) {
        found = found.filter((m) => m.parsed.components.some((c) => namesSaltExactly(w, c.salt)) || namesSaltExactly(w, m.name));
      }
      const asked = Math.max(bindings.length, new Set(ingredientWords).size);
      const formTyped = wantLiquid || words.some((w) => FORM_WORD.test(w));
      if (asked > 0 || !formTyped) {
        const extra = (m: Medicine) => (asked > 0 ? Math.max(0, m.parsed.components.length - asked) : 0);
        const fr = (m: Medicine) => (formTyped ? 0 : formRank(m));
        // a name that states the ingredient typed ("... Cyanocobalamin 1000mcg ...") before one that only contains it
        // under another name ("... Vitamin B12 7.5mcg")
        const named = new Set(ingredientWords);
        const stated = (m: Medicine) => (named.size === 0 || [...named].every((w) => namesSaltExactly(w, m.name)) ? 0 : 1);
        // the salt or liquid word typed, when a name says it ("Amlodipine Besilate ...", "... Syrup"), ranks it first
        const typedWords = [...saltWords, ...(wantLiquid ? liquidWords : [])];
        const says = (m: Medicine) => (typedWords.length === 0 || typedWords.every((w) => normaliseQuery(m.name).split(" ").some((t) => t.startsWith(w.replace(/s$/, "")))) ? 0 : 1);
        found = found.map((m, i) => ({ m, i })).sort((a, b) => stated(a.m) - stated(b.m) || extra(a.m) - extra(b.m) || says(a.m) - says(b.m) || fr(a.m) - fr(b.m) || a.i - b.i).map((x) => x.m);
      }
      return { found: found.slice(0, limit), ingredientWords };
  }

  return {
    search(q, limit = 40) {
      if (!B12.test(q)) return searchOne(q, limit);
      // both forms of vitamin B12, methylcobalamin first
      const seen = new Set<string>();
      return [...searchOne(q.replace(B12, "methylcobalamin"), limit), ...searchOne(q.replace(B12, "cyanocobalamin"), limit)]
        .filter((m) => (seen.has(m.id) ? false : (seen.add(m.id), true)))
        .slice(0, limit);
    },
    combinationsOnly(q) {
      if (B12.test(q)) return false;
      const { found, ingredientWords } = searchDetailed(q, 40);
      if (ingredientWords.length === 0 || found.length === 0) return false;
      // every result has an ingredient besides the one(s) typed ("diclofenac potassium" is one ingredient, two words)
      const named = (m: Medicine) => m.parsed.components.filter((c) => ingredientWords.some((w) => namesSaltExactly(w, c.salt))).length;
      return found.every((m) => m.parsed.components.length > named(m));
    },
    correction(q) {
      const words = normaliseQuery(q).split(" ");
      const first = this.search(q, 1)[0];
      if (!first) return null;
      const doc = new Set(normaliseQuery(`${first.name} ${first.parsed.components.map((c) => c.salt).join(" ")} ${first.group}`).split(" "));
      let changed = false;
      const fixed = words.map((w) => {
        // only name words of 5+ letters that the result doesn't contain, whole or as the start of a word
        if (w.length < 5 || /\d/.test(w) || [...doc].some((t) => t.startsWith(w))) return w;
        const best = [...doc].filter((t) => t.length >= 4).map((t) => ({ t, d: editDistance(t, w, 2) })).sort((a, b) => a.d - b.d)[0];
        if (!best || best.d > 2) return w;
        changed = true;
        return best.t;
      });
      return changed ? fixed.join(" ") : null;
    },
  };
}
