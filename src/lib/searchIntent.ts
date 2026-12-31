// What a search query asks for, before any medicine is matched (QA Round 2, F-11/F-12/F-13).
//   - A query whose letters are all removed by cleaning ("पैन 40" -> "40") or that is only numbers must never match
//     medicines by strength alone: it gets no product results (conditions can still match).
//   - Everyday Hindi/Hinglish filler ("ki", "dawa", "goli") is not part of a medicine's name.
//   - "bp", "sugar" and "thyroid" ask about a condition, not a product with that word in its name.
//   - Common abbreviations ("ORS", "HCQ") mean an ingredient: search for it, not for brands that start with the letters.
import { otherMassUnits } from "./normalise";
import { editDistance } from "./stripText";

const FILLER = new Set(["ki", "ka", "ke", "ko", "dawa", "dawai", "davai", "dava", "goli", "golee", "golia", "goliyan", "medicine", "ke liye", "liye", "wali", "vali",
  // no product name in the catalogue has any of these words (checked 30 Dec 2026)
  "price", "prices", "cost", "rate", "mrp", "buy", "online", "order", "uses", "used", "substitute", "substitutes", "composition"]);
/** What a prescription puts before the name ("Tab. Dolo 650", "Syp Calpol"): names have it at the end */
const FORM_FIRST = /^(?:tabs?|tablets?|caps?|capsules?|syp|syrup|susp|suspension|inj|injection|drops?|oint|ointment|cream|gel|inhaler|rotacaps?|respules?)$/;
const UNIT_OR_FORM = /^(?:\d*(?:mg|mcg|ml|gm?|kg|iu|units?)|tabs?|tablets?|caps?|capsules?|syrup|syp|susp|oint|injection|inj|drops?|cream|gel|ointment|suspension|strip|bottle|sachet)$/;
const CONDITION_ONLY = new Set(["bp", "sugar", "thyroid", "pressure", "blood pressure", "high bp", "low bp", "diabetes"]);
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
  const lower = raw.toLowerCase().trim()
    .replace(/^t\.\s*(?=[a-z]{3})/, "tab ") // "T. Dolo 650", as doctors write it
    .replace(/(\d),(?=\d{3}(?!\d))/g, "$1") // "60,000 IU"
    .replace(/\bside effects?\b/g, " ")
    // how many are in the pack is no part of the name: "10s", "15's", "strip of 15", "tablet 15 tablets"
    .replace(/\b\d{1,3}\s*['’]?s\b/g, " ")
    .replace(/\b(?:strip|pack|packet|box) of \d+\b/g, " ")
    .replace(/(?<=\b(?:tab|tablet|cap|capsule)s?\s+)\d+\s*(?=(?:tablet|capsule)s?\b)/g, " ");
  // only Latin letters and digits can match a medicine name: Devanagari is matched through conditions instead
  const latin = lower.replace(/[^a-z0-9%./ ]+/g, " ").replace(/\.(?!\d)/g, " ").replace(/\s+/g, " ").trim();
  let words = latin.split(" ").filter((w) => w && !FILLER.has(w));
  if (words.length > 1 && FORM_FIRST.test(words[0]) && /^[a-z]/.test(words[1]) && !UNIT_OR_FORM.test(words[1])) words = [...words.slice(1), words[0]];
  // a strength typed before the name ("650 dolo", "500mg paracetamol"): names put it after, so move it there
  const lead = words.findIndex((w) => !/^\d+(?:\.\d+)?(?:mg|mcg|ml|gm?|iu)?$/.test(w) && !/^(?:mg|mcg|ml|gm?|iu)$/.test(w));
  if (lead > 0 && /^\d/.test(words[0]) && /^[a-z]{3,}/.test(words[lead])) words = [...words.slice(lead), ...words.slice(0, lead)];
  const text = words.join(" ");
  // a strength or a dosage form alone ("10 mg", "500 tablet") names no medicine
  if (!words.some((w) => /[a-z]{2,}/.test(w) && !UNIT_OR_FORM.test(w))) return { kind: "none", reason: "no-letters" };
  if (CONDITION_ONLY.has(text) || (words.length < latin.split(" ").length && CONDITION_ONLY.has(words[0]))) return { kind: "none", reason: "condition-only" };
  const alias = ALIASES[text];
  if (alias) return { kind: "alias", text: alias };
  return { kind: "name", text };
}

/** Typed in Hindi, Marathi or any letters we can't search names in ("डोलो 650"), or a number alone: not finding it says
 *  nothing about our list, so it must never be answered with "isn't in our list" */
export const cannotSearch = (raw: string): boolean => {
  const pq = productQuery(raw);
  return pq.kind === "none" && pq.reason === "no-letters";
};

/** Letters outside the Latin script, so the advice can be "type it in English letters" (the µ of "10 µg" is a Greek letter: not counted) */
export const otherScript = (raw: string): boolean => /[^\P{L}\p{Script=Latin}µμ]/u.test(raw);

/** "Opthalmic" and the like: over a hundred names in the 2022 catalogue are misspelled, so both spellings find both */
export const sameSpelling = (s: string): string => s.replace(/oph?tha?l[ai]?mic|ophtalmic/g, "ophthalmic");

const tokens = (s: string) => sameSpelling(s.toLowerCase()).split(/[^a-z0-9.]+|\.(?!\d)/).filter(Boolean);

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

/** True while one word is still being typed ("dol"), rather than a name with its strength or form ("dolo 650") */
export const isOneWord = (text: string) => /^[a-z]+$/i.test(text.trim());

/** Of the products named exactly the word typed, how many come first; and how many of each longer name follow */
const EXACT_FIRST = 5;
const PER_NAME = 3;

/** Of the products named exactly the word typed, how many stand before a name one letter longer */
export const NEXT_AFTER = 2;

/**
 * The brand one letter longer than the word typed ("dolo" for "dol"), when it has more than a few products and no longer
 * name has more: whoever typed "dol" may well be a letter short of it. "pan" has none (Pancef has more than Pant), so
 * its products stay together.
 */
export function nextLetterName(typed: string, hits: { name: string }[]): string | null {
  const word = typed.toLowerCase();
  const count = new Map<string, number>();
  for (const h of hits) {
    const w = tokens(h.name)[0] ?? "";
    if (word && w.startsWith(word)) count.set(w, (count.get(w) ?? 0) + 1);
  }
  const [best] = [...count].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length);
  return best && best[0].length === word.length + 1 && best[1] > PER_NAME ? best[0] : null;
}

/**
 * The order for as-you-type suggestions of one word. "dol" is a brand, but also the start of "dolo": listing every Dol
 * product first left no room for Dolo. So the word itself comes first, then the longer names, those with the most
 * products first (the shorter name on a tie), a few of each; whatever is left follows.
 */
export function suggestOrder<T extends { id: string; name: string; form: string }>(exact: T[], rest: T[], typed = tokens(exact[0]?.name ?? "")[0] ?? ""): T[] {
  const names = new Map<string, T[]>();
  for (const h of sortBrands(rest)) {
    const word = tokens(h.name)[0] ?? "";
    names.set(word, [...(names.get(word) ?? []), h]);
  }
  const next = nextLetterName(typed, rest);
  const soon = (names.get(next ?? "") ?? []).slice(0, PER_NAME);
  if (next) names.delete(next);
  const bySize = [...names].sort(([a, x], [b, y]) => y.length - x.length || a.length - b.length).map(([, g]) => g);
  const first = [...exact.slice(0, NEXT_AFTER), ...soon, ...exact.slice(NEXT_AFTER, EXACT_FIRST), ...bySize.flatMap((g) => g.slice(0, PER_NAME))];
  const shown = new Set(first.map((h) => h.id));
  return [...first, ...[...exact, ...rest].filter((h) => !shown.has(h.id))];
}

/** The names that only start with the word typed, for the results page: the names with the most products first, a few of
 *  each ("dolo" for "dol"), and no more than `limit`. A name one letter longer than the word typed is the first */
export function startsOrder<T extends { id: string; name: string; form: string }>(rest: T[], limit = 40, typed = ""): T[] {
  return suggestOrder([], rest, typed).slice(0, limit);
}

/** A form word typed with a brand name ("calpol syrup"): people say "syrup" for suspensions and drops too */
const FORM_WORDS: [RegExp, string[]][] = [
  [/^(?:syrups?|syp|suspensions?|susp|liquids?)$/, ["syrup", "suspension", "solution", "liquid", "emulsion", "drops"]],
  [/^(?:tablets?|tabs?)$/, ["tablet"]],
  [/^(?:capsules?|caps?)$/, ["capsule"]],
  [/^(?:injections?|inj|vials?|infusions?)$/, ["injection", "infusion"]],
  [/^drops?$/, ["drops"]],
  [/^(?:inhalers?|rotacaps?|respules?)$/, ["inhaler"]],
  [/^(?:creams?|ointments?|oint|gels?)$/, ["cream", "ointment", "gel"]],
];

/** "calpol syrup" -> the name to look up ("calpol") and the forms asked for; null when no form word was typed, or
 *  nothing but the form word would be left */
export function splitFormWord(text: string): { name: string; forms: string[] } | null {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const forms: string[] = [];
  const rest = words.filter((w) => {
    const hit = FORM_WORDS.find(([re]) => re.test(w));
    if (hit) forms.push(...hit[1]);
    return !hit;
  });
  if (forms.length === 0 || !rest.some((w) => /^[a-z]{3,}/.test(w))) return null;
  return { name: rest.join(" "), forms };
}

/**
 * The brand names for a query: `exact` answers it, `rest` only starts the same way.
 * The full text is always tried first: a form word is often part of the name, and not always at its end ("Divagest
 * 300mg Tablet SR"). Only when no name has every word typed is the form word read as a request ("calpol syrup"): then
 * the brand's products in that form are the answer, and its other forms are `rest`, never counted as a match.
 */
export async function findBrands<T extends { id: string; name: string; form: string }>(
  text: string,
  searchNames: (q: string, limit?: number) => Promise<T[]>,
  limit = 40,
): Promise<{ exact: T[]; rest: T[] }> {
  const hits = await searchNames(text, limit);
  const whole = hits.filter((h) => isWholeWordMatch(h.name, text));
  // the strength typed in the other unit ("thyronorm 0.05mg" for "Thyronorm 50mcg Tablet")
  for (const inOther of whole.length === 0 ? otherMassUnits(text) : []) {
    const same = (await searchNames(inOther, limit)).filter((h) => isWholeWordMatch(h.name, inOther));
    if (same.length > 0) return { exact: sortBrands(same), rest: [] };
  }
  // "dolo 650 mg" for "Dolo 650 Tablet": many names print the strength without its unit. The number must be there in full
  // ("dolo 65 mg" is not Dolo 650)
  const bare = text.replace(/(\d)\s*mg\b/gi, "$1");
  if (whole.length === 0 && bare !== text) {
    const again = await findBrands(bare, searchNames, limit);
    const numbers = bare.match(/\d+(?:\.\d+)?/g) ?? [];
    const exact = again.exact.filter((h) => numbers.every((n) => tokens(h.name).includes(n)));
    if (exact.length > 0) return { exact, rest: again.rest };
  }
  const others = hits.filter((h) => !whole.includes(h));
  const split = whole.length === 0 ? splitFormWord(text) : null;
  if (!split) return { exact: sortBrands(whole), rest: sortBrands(others) };
  const named = (await searchNames(split.name, limit)).filter((h) => isWholeWordMatch(h.name, split.name));
  const asked = named.filter((h) => split.forms.includes(h.form));
  const seen = new Set(named.map((h) => h.id));
  return { exact: sortBrands(asked), rest: [...sortBrands(named.filter((h) => !asked.includes(h))), ...sortBrands(others.filter((h) => !seen.has(h.id)))] };
}

export type WithPacks<T> = T & { otherPacks: string[] };
/** How long search may wait to find out which entries are only another pack; after that they are shown separately */
const MERGE_BUDGET_MS = 1500;

/**
 * One product listed for several packs ("Dolo 500 Tablet": strips of 10 and of 15) is shown once, naming the others.
 * A shared NAME proves nothing: "Bevacizab Injection" is both 100 mg and 400 mg, and over a thousand names are used by
 * more than one maker. So entries merge only when the data says the composition and the maker are the same too; when
 * that can't be read (offline, slow), they all stay.
 */
export async function mergePacks<T extends { id: string; shard: string; name: string; pack: string }>(
  hits: T[],
  product: (id: string, shard: string) => Promise<{ product: { manufacturer: string }; group: { key: string } } | null>,
): Promise<WithPacks<T>[]> {
  const nameKey = (h: T) => h.name.toLowerCase().replace(/\s+/g, " ").trim();
  const count = new Map<string, number>();
  for (const h of hits) count.set(nameKey(h), (count.get(nameKey(h)) ?? 0) + 1);
  const identity = new Map<string, string>();
  const look = Promise.all(
    hits.filter((h) => count.get(nameKey(h))! > 1).map(async (h) => {
      const found = await product(h.id, h.shard).catch(() => null);
      if (found) identity.set(h.id, `${nameKey(h)}|${found.group.key}|${found.product.manufacturer}`);
    }),
  );
  if (count.size < hits.length) await Promise.race([look, new Promise((r) => setTimeout(r, MERGE_BUDGET_MS))]);
  const out: WithPacks<T>[] = [];
  const first = new Map<string, WithPacks<T>>();
  for (const h of hits) {
    const same = identity.get(h.id);
    const kept = same === undefined ? undefined : first.get(same);
    if (kept) {
      if (h.pack !== kept.pack && !kept.otherPacks.includes(h.pack)) kept.otherPacks.push(h.pack);
      continue;
    }
    const entry = { ...h, otherPacks: [] as string[] };
    if (same !== undefined) first.set(same, entry);
    out.push(entry);
  }
  return out;
}
