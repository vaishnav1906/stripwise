// Prohibited fixed-dose combinations (Section 26A, Drugs and Cosmetics Act, 1940): the matching rules, shared by the
// data build (which keeps banned products out of every comparison) and the app (which warns when someone checks one).
// The rules are made from data/curated/banned-fdcs.json (specific bans) and data/curated/banned-classes.json
// (category bans, with their members by WHO ATC class) by scripts/ingest/banned.ts, and served at /data/banned.json.
//
// Two outcomes:
//   "banned"  the composition falls under a ban in force whose wording leaves no room for judgement;
//   "review"  it may fall under a category ban whose application needs a qualified reviewer's judgement. StripWise
//             doesn't call it banned, but offers no alternatives or savings for it until the question is settled.
import type { Parsed, Release } from "./types";

export type BanKind = "banned" | "review";

/**
 * One rule. `salts` has one list per ingredient position: the product needs a different ingredient matching each
 * list ("*" matches any other ingredient). `extra` says what more ingredients mean: "exact" (then it isn't this ban),
 * "allowed" (still this ban) or "review" (needs a reviewer).
 */
export type BannedRule = {
  kind: BanKind;
  salts: string[][];
  extra: "exact" | "allowed" | "review";
  /** strengths in mg, one per position; a liquid's strengths may be per ml or per 5 ml */
  variants: number[][];
  /** strengths that are exempt from the ban ("other than INH 300 mg + ethambutol 800 mg") */
  allowedVariants?: number[][];
  /** dosage-form families the ban covers; null = every form */
  forms: string[] | null;
  /** the ban names a release type ("Aceclofenac (SR) + Paracetamol", "... dispersible tablets"): only that type */
  release: Release | null;
  /** ingredient sets the notification itself exempts ("excluding tamsulosin + deflazacort") */
  except?: string[][];
  notification: string;
  date: string;
  /** the category wording, for category rules */
  label?: string;
  /** single-drug rules: only strengths above these (mg, one per position), e.g. "Nimesulide above 100 mg" */
  above?: number[];
  /** why a "review" rule needs a reviewer */
  why?: string;
  /** single-drug rules: what the ban rests on. "gazette": the notification itself was read (Class A);
   *  "consolidated-list": only CDSCO's consolidated banned-drugs list (Class B). Missing = the weaker claim. */
  evidence?: "gazette" | "consolidated-list";
};

export type BanMatch = { rule: BannedRule; kind: BanKind };

// ------------------------------------------------------------------ names

/** Official name variants (INN / BAN / IP) that mean the same substance. */
const WORD_SYNONYMS: Record<string, string> = {
  chlorphenamine: "chlorpheniramine", flupenthixol: "flupentixol", benzhexol: "trihexyphenidyl", acetaminophen: "paracetamol",
  amoxycillin: "amoxicillin", dicycloverine: "dicyclomine", metamizole: "analgin", dipyrone: "analgin", frusemide: "furosemide",
  cefalexin: "cephalexin", benzatropine: "benztropine", sulphamethoxazole: "sulfamethoxazole", sulphadiazine: "sulfadiazine",
  phenobarbital: "phenobarbitone", hyoscyamine: "hyoscyamine", meclozine: "meclizine", albuterol: "salbutamol",
  clofedanol: "chlophedianol", oxyphenbutazone: "oxyphenbutazone", tetracyclin: "tetracycline", levomefolate: "methylfolate",
};
/** Salt and water words that don't change which substance it is. Kept when nothing else would remain ("sodium chloride"). */
const SALT_WORDS = new Set(
  ("hydrochloride hcl dihydrochloride maleate sodium potassium calcium magnesium phosphate sulphate sulfate acetate citrate " +
    "hydrobromide bromide mesylate succinate tartrate fumarate besylate besilate dihydrate trihydrate monohydrate hemihydrate " +
    "anhydrous propionate dipropionate valerate butylbromide methylbromide ip bp usp eq equivalent to").split(" "),
);

/** The name used for matching: synonyms unified, salt words dropped. "Chlorphenamine Maleate" -> "chlorpheniramine". */
export function banKey(salt: string): string {
  let words = salt.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(Boolean).map((w) => WORD_SYNONYMS[w] ?? w);
  let s = words.join(" ");
  // L-methylfolate is written many ways: "L-5-Methyl tetrahydrofolate calcium", "L-Methylfolate", "levomefolate"
  if (/methyl\s*(?:\d\s*)?(?:tera|tetra)?\s*hydro\s*folate|methylfolate|\bmthf\b/.test(s)) return "methylfolate";
  // "Calcium Carbonate from an organic source eq. to elemental calcium": the substance is what comes first
  const cut = words.findIndex((w, i) => i > 0 && (w === "eq" || w === "equivalent" || w === "equiv" || w === "from"));
  if (cut > 0) words = words.slice(0, cut);
  // salt words are dropped after the substance ("Diclofenac Potassium"), never when they lead it ("Calcium Carbonate")
  const kept = words.filter((w, i) => i === 0 || !SALT_WORDS.has(w));
  if (kept.length > 0) words = kept;
  s = words.join(" ");
  return s;
}

/** "chlorpheniramine" matches "chlorpheniramine", "chlorpheniramine maleate"; "*" matches anything */
function saltMatches(productSalt: string, member: string): boolean {
  if (member === "*") return true;
  const a = banKey(productSalt);
  const b = banKey(member);
  return a === b || a.startsWith(b + " ") || b.startsWith(a + " ");
}

// ------------------------------------------------------------------ forms

/**
 * Dosage-form families: a ban on "Ofloxacin + Ornidazole suspension" covers the same combination sold as a syrup,
 * and a ban on an injection covers the infusion. Eye, ear and nose drops are never an oral liquid.
 */
export function formFamily(form: string, route?: string | null): string {
  if (["syrup", "suspension", "solution", "liquid", "emulsion"].includes(form)) return "oral-liquid";
  if (form === "drops") return route && route !== "oral" ? `drops-${route}` : "oral-liquid";
  if (form === "injection" || form === "infusion") return "parenteral";
  return form;
}
/** "internal use": taken by mouth or given by injection */
export const INTERNAL_FAMILIES = ["tablet", "capsule", "oral-liquid", "granules", "powder", "sachet", "film", "lozenge", "parenteral"];
export const ORAL_FAMILIES = INTERNAL_FAMILIES.filter((f) => f !== "parenteral");

// ------------------------------------------------------------------ strengths

const toMg = (s?: { value: number; unit: string }) => (!s ? NaN : s.unit === "mcg" || s.unit === "µg" ? s.value / 1000 : s.unit === "g" ? s.value * 1000 : s.value);
const close = (x: number, y: number) => Math.abs(x - y) < 1e-6 * Math.max(1, Math.abs(x));

/** The product's strengths in the order of `order`, as the candidate readings a notification might mean:
 *  as written, and for liquids given per ml also per 5 ml and per 10 ml (notifications state liquids per 5 ml). */
function strengthReadings(parsed: Parsed, order: number[]): number[][] {
  const comps = parsed.components;
  const perMl = order.map((i) => {
    const s = comps[i].strength;
    if (!s) return NaN;
    const mg = toMg(s);
    return s.per && s.per.unit === "ml" ? mg / (s.per.value || 1) : NaN;
  });
  const asWritten = order.map((i) => toMg(comps[i].strength));
  const out = [asWritten];
  if (perMl.every(Number.isFinite)) for (const m of [1, 5, 10]) out.push(perMl.map((v) => v * m));
  return out;
}
const anyVariantMatches = (readings: number[][], variants: number[][]) =>
  variants.some((v) => readings.some((r) => v.every((x, k) => Number.isFinite(r[k]) && close(x, r[k]))));

// ------------------------------------------------------------------ matching

/** Assign a different product ingredient to each position (small lists: plain backtracking). */
function assign(comps: Parsed["components"], positions: string[][]): number[] | null {
  const used = new Set<number>();
  const order: number[] = [];
  const go = (p: number): boolean => {
    if (p === positions.length) return true;
    const wildcard = positions[p].includes("*");
    for (let i = 0; i < comps.length; i++) {
      if (used.has(i)) continue;
      if (!wildcard && !positions[p].some((m) => saltMatches(comps[i].salt, m))) continue;
      used.add(i);
      order.push(i);
      if (go(p + 1)) return true;
      used.delete(i);
      order.pop();
    }
    return false;
  };
  return go(0) ? order : null;
}

function matchOne(parsed: Parsed, r: BannedRule, route?: string | null): BanKind | null {
  const comps = parsed.components;
  // a combination rule needs a combination; a single-drug rule (one position, extra "allowed") also covers products
  // that contain the drug with anything else
  if ((comps.length < 2 && r.salts.length > 1) || comps.length === 0 || comps.length < r.salts.length) return null;
  if (r.extra === "exact" && comps.length !== r.salts.length) return null;
  // fill named positions before wildcards, so "*" never takes the ingredient a named position needs
  const sortedPositions = r.salts.map((s, i) => ({ s, i })).sort((a, b) => Number(a.s.includes("*")) - Number(b.s.includes("*")));
  const order = assign(comps, sortedPositions.map((x) => x.s));
  if (!order) return null;
  const byPosition: number[] = new Array(r.salts.length);
  sortedPositions.forEach((x, k) => (byPosition[x.i] = order[k]));
  if (r.forms && !r.forms.includes(formFamily(parsed.form, route))) return null;
  // a single-drug rule on oral liquids never covers an eye, ear or nose product listed as a "solution" (Zymaxid
  // ophthalmic solution is gatifloxacin, but not "for systemic use")
  if (r.salts.length === 1 && route && route !== "oral" && formFamily(parsed.form, route) === "oral-liquid") return null;
  if (r.release && r.release !== parsed.release) return null;
  if (r.except?.some((set) => set.length === comps.length && set.every((m) => comps.some((c) => saltMatches(c.salt, m))))) return null;
  if (r.above && !r.above.every((mg, k) => toMg(comps[byPosition[k]].strength) > mg)) return null;
  const readings = strengthReadings(parsed, byPosition);
  if (r.variants.length && !anyVariantMatches(readings, r.variants)) return null;
  if (r.allowedVariants?.length && anyVariantMatches(readings, r.allowedVariants)) return null;
  const extra = comps.length > r.salts.length;
  return extra && r.extra === "review" ? "review" : r.kind;
}

/** The ban a parsed product falls under, if any. A "banned" match wins over a "review" one. */
export function banFor(parsed: Parsed, rules: BannedRule[], route?: string | null): BanMatch | null {
  let review: BanMatch | null = null;
  for (const r of rules) {
    const k = matchOne(parsed, r, route ?? parsed.route ?? null);
    if (k === "banned") return { rule: r, kind: "banned" };
    if (k === "review" && !review) review = { rule: r, kind: "review" };
  }
  return review;
}

/** Only definite bans (kept for callers that just need a yes/no on "prohibited"). */
export function bannedRuleFor(parsed: Parsed, rules: BannedRule[]): BannedRule | null {
  const m = banFor(parsed, rules);
  return m && m.kind === "banned" ? m.rule : null;
}
