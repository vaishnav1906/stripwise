// What a search query asks for, before any medicine is matched (QA Round 2, F-11/F-12/F-13).
//   - A query whose letters are all removed by cleaning ("पैन 40" -> "40") or that is only numbers must never match
//     medicines by strength alone: it gets no product results (conditions can still match).
//   - Everyday Hindi/Hinglish filler ("ki", "dawa", "goli") is not part of a medicine's name.
//   - "bp", "sugar" and "thyroid" ask about a condition, not a product with that word in its name.
//   - Common abbreviations ("ORS", "HCQ") mean an ingredient: search for it, not for brands that start with the letters.
import { editDistance } from "./stripText";

const FILLER = new Set(["ki", "ka", "ke", "ko", "dawa", "dawai", "davai", "dava", "goli", "golee", "golia", "goliyan", "medicine", "ke liye", "liye", "wali", "vali"]);
const UNIT_OR_FORM = /^(?:\d*(?:mg|mcg|ml|gm?|kg|iu|units?)|tabs?|tablets?|caps?|capsules?|syrup|injection|inj|drops?|cream|gel|ointment|suspension|strip|bottle|sachet)$/;
const CONDITION_ONLY =new Set(["bp", "sugar", "thyroid", "pressure", "blood pressure", "high bp", "low bp", "diabetes"]);
/** Abbreviation -> the ingredient words the official generic names use */
export const ALIASES: Record<string, string> = {
  ors: "oral rehydration salts", "ors powder": "oral rehydration salts", "ors sachet": "oral rehydration salts",
  hcq: "hydroxychloroquine", cpm: "chlorpheniramine", asa: "aspirin", mtx: "methotrexate", inh: "isoniazid",
  "tmp smx": "sulfamethoxazole trimethoprim", cotrimoxazole: "sulfamethoxazole trimethoprim", "co trimoxazole": "sulfamethoxazole trimethoprim",
  amoxyclav: "amoxicillin clavulanate", "amox clav": "amoxicillin clavulanate",
};

export type ProductQuery =
  | { kind: "none"; reason: "no-letters" | "condition-only" }
  | { kind: "alias"; text: string }
  | { kind: "name"; text: string };

export function productQuery(raw: string): ProductQuery {
  const lower = raw.toLowerCase().trim();
  // only Latin letters and digits can match a medicine name: Devanagari is matched through conditions instead
  const latin = lower.replace(/[^a-z0-9%./ ]+/g, " ").replace(/\s+/g, " ").trim();
  const words = latin.split(" ").filter((w) => w && !FILLER.has(w));
  const text = words.join(" ");
  // a strength or a dosage form alone ("10 mg", "500 tablet") names no medicine
  if (!words.some((w) => /[a-z]{2,}/.test(w) && !UNIT_OR_FORM.test(w))) return { kind: "none", reason: "no-letters" };
  if (CONDITION_ONLY.has(text) || (words.length < latin.split(" ").length && CONDITION_ONLY.has(words[0]))) return { kind: "none", reason: "condition-only" };
  const alias = ALIASES[text];
  if (alias) return { kind: "alias", text: alias };
  return { kind: "name", text };
}

const tokens = (s: string) => s.toLowerCase().split(/[^a-z0-9.]+/).filter(Boolean);

/**
 * Is this brand name an answer to the query, or only a name that starts the same way? Every word typed must be a
 * whole word of the name ("dolo 650" -> "Dolo 650 Tablet"); only a number may be unfinished ("dolo 65").
 * "Relide" is not an answer for "Relidep 10mg": that goes under "Did you mean…?".
 */
export function isWholeWordMatch(name: string, query: string): boolean {
  const n = tokens(name);
  const q = tokens(query);
  if (q.length === 0) return false;
  if (q.every((w, i) => n.includes(w) || (i === q.length - 1 && /^\d/.test(w) && n.some((x) => x.startsWith(w))))) return true;
  // typed without spaces ("pan40" for "Pan 40"): the same whole words run together
  const joined = q.join("");
  for (let k = 1; k <= n.length; k++) {
    const head = n.slice(0, k).join("");
    if (head === joined) return true;
    if (joined.startsWith(head) === false && head.length > joined.length) {
      // an unfinished number at the end ("pan4" is still typing "pan 40")
      return /\d$/.test(joined) && head.startsWith(joined) && /^\d/.test(n[k - 1]) && n.slice(0, k - 1).join("") !== "" && joined.startsWith(n.slice(0, k - 1).join(""));
    }
  }
  return false;
}

/** Brand names one letter away from what was typed (a missing, extra or swapped letter): "Did you mean…?" only. */
export function isNearMiss(name: string, query: string): boolean {
  const first = tokens(name)[0] ?? "";
  const q = tokens(query)[0] ?? "";
  if (q.length < 4 || first === q) return false;
  return Math.abs(first.length - q.length) <= 1 && (editDistance(first, q, 1) <= 1 || isSwap(first, q));
}

/** A first word of at least this many letters may have two slips in it ("Azithrol" typed "Azitrhal") */
export const LONG_WORD = 8;
/** A slip in the FIRST letter ("Kolo" for "Dolo") is looked for only in words this long: shorter ones have too many lookalikes */
export const FIRST_LETTER_MIN = 5;

/** How many slips apart two words are: 1 for one letter missing, added, changed or two neighbours swapped; 2 for two
 *  such slips; 3 for more. */
export function slipDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (editDistance(a, b, 1) <= 1 || isSwap(a, b)) return 1;
  return editDistance(a, b, 2) <= 2 ? 2 : 3;
}

/**
 * For "Did you mean…?" only: how near a brand name is to what was typed, by their first words. 1 = one slip (anywhere,
 * the first letter included); 2 = two slips, allowed only when both words are long; null = not near (or the same word).
 */
export function nearDistance(name: string, query: string): 1 | 2 | null {
  const first = tokens(name)[0] ?? "";
  const q = tokens(query)[0] ?? "";
  if (q.length < 4 || first === q) return null;
  const d = slipDistance(first, q);
  if (d === 1) return 1;
  if (d === 2 && q.length >= LONG_WORD && first.length >= LONG_WORD - 1) return 2;
  return null;
}

/** Two neighbouring letters swapped ("Dlo" for "Dol"): one slip, though plain edit distance counts it as two. */
export function isSwap(a: string, b: string): boolean {
  if (a.length !== b.length || a === b) return false;
  const diff = [...a].map((c, i) => (c !== b[i] ? i : -1)).filter((i) => i >= 0);
  return diff.length === 2 && diff[1] === diff[0] + 1 && a[diff[0]] === b[diff[1]] && a[diff[1]] === b[diff[0]];
}

/** Tablets and capsules first, then other medicines by mouth, then the rest, injections last */
const BRAND_FORM_ORDER: Record<string, number> = {
  tablet: 0, capsule: 0,
  syrup: 1, suspension: 1, solution: 1, granules: 1, sachet: 1, powder: 1, liquid: 1, emulsion: 1, lozenge: 1,
  injection: 3, infusion: 3,
};
/**
 * The order brand names are listed in: by form (as above), then by the first number in the name ("Dolo 500", "Dolo
 * 650", "Dolo 1000mg"), then as found. Alphabetical order put "Dolo 1000mg Infusion" first and Dolo 650 last.
 */
export function sortBrands<T extends { name: string; form: string }>(hits: T[]): T[] {
  const num = (n: string) => {
    const m = n.match(/\d+(?:\.\d+)?/);
    return m ? Number(m[0]) : Infinity;
  };
  return hits
    .map((h, i) => ({ h, i }))
    .sort((a, b) => (BRAND_FORM_ORDER[a.h.form] ?? 2) - (BRAND_FORM_ORDER[b.h.form] ?? 2) || num(a.h.name) - num(b.h.name) || a.i - b.i)
    .map((x) => x.h);
}
