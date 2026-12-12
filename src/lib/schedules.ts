// "Can I buy it myself?" India's prescription schedules (Drugs Rules, 1945), in plain words.
//   H  : sold only against a doctor's prescription.          H1: the same, and the pharmacist records each sale.
//   X  : strictly controlled; the pharmacist keeps a copy.    G : label warns "only under medical supervision".
// The lists name substances; two class entries in Schedule H (antibiotics, corticosteroids) cover whole groups.
// There is NO official list of non-prescription medicines in India, and newer medicines are prescription-only through
// their approval even when no schedule names them. So "not found" is never shown as "you can buy it freely": the
// person is told how to read the label instead. The sourced record is data/curated/drug-schedules.json; the app
// bundles the compact name list made from it by scripts/build-schedules.ts.
import raw from "../data/schedule-names.json";
import { editDistance } from "./stripText";
import { canonicalSalt } from "./normalise";
import type { Form } from "./types";

export type Schedule = "X" | "H1" | "H" | "G";
export type ScheduleInfo =
  /** a named (or class) schedule applies */
  | { kind: "scheduled"; schedule: Schedule; byClass?: "antibiotic" | "corticosteroid"; salts: string[]; variantOf?: string }
  /** the ingredient is scheduled, but creams, gels and drops for external use are exempt (Schedule H Note 2, G Note) */
  | { kind: "external-exempt"; schedule: Schedule; salts: string[] }
  /** an injection or biological (insulin, vaccines: Schedules C and C(1)) not on a stricter schedule: needs a doctor */
  | { kind: "injection" }
  /** not named on H, H1, X or G: check the label */
  | { kind: "unlisted" };

type Lists = Record<Schedule, string[]> & { asOf: string };
const lists = raw as unknown as Lists;
export const SCHEDULES_AS_OF = lists.asOf;
export const SCHEDULES_SOURCE_URL = "https://cdsco.gov.in/opencms/resources/UploadCDSCOWeb/2022/drug_rules/Drugs%20Rules,%201945.pdf";

/** Spelling slips in the published schedule text (kept as printed in the source file). Each one checked against the
 *  CDSCO PDF of the Drugs Rules, 1945 (Schedule H entry numbers in brackets). */
const TYPOS: Record<string, string> = {
  pantopiazole: "pantoprazole", aliopurinol: "allopurinol", cerdinir: "cefdinir", tniacetazone: "thiacetazone",
  clopidogre: "clopidogrel", // H 128 "Clopidogre! Bisulphate"
  monteiukast: "montelukast", // H 336 "Monteiukast Sodium"
  danazole: "danazol", // H 139
  digoxine: "digoxin", // H 152
};

/**
 * A different salt of a substance the schedule names ("Metoprolol Tartrate" is listed; metoprolol succinate is not).
 * Note 2 covers "the salts, esters, derivatives ... of the above substances", so these are shown as prescription-only,
 * the cautious reading, but marked as an interpretation awaiting a regulatory reviewer: never as settled.
 */
const SALT_VARIANTS: Record<string, string> = {
  "metoprolol succinate": "metoprolol tartrate",
  "s metoprolol succinate": "metoprolol tartrate",
  "mycophenolate sodium": "mycophenolate mofetil",
  "valproic acid": "sodium valproate",
  "alendronic acid": "alendronate sodium",
};
const RANK: Record<Schedule, number> = { X: 4, H1: 3, H: 2, G: 1 };
/** Words that name a salt part or a kind of preparation, never a medicine on their own */
const GENERIC_WORDS = new Set([
  "sodium", "potassium", "calcium", "magnesium", "disodium", "dipotassium", "citrate", "chloride", "acetate", "sulphate",
  "sulfate", "phosphate", "maleate", "tartrate", "bromide", "hydrochloride", "acid", "salts", "salt", "all", "types", "type",
  "preparations", "preparation", "its", "their", "derivatives", "esters", "oral", "injectable", "forms", "form",
]);

/** "Isosorbide Dinitrate/Mononitrate" names two substances, isosorbide dinitrate and isosorbide mononitrate;
 *  "Diclofenac Sodium/Potassium/Acid" names three. */
function splitAlternatives(part: string): string[] {
  const m = part.trim().match(/^(.*\s)?([A-Za-z-]+(?:\/[A-Za-z-]+)+)$/);
  if (!m) return [part];
  return m[2].split("/").map((alt) => `${m[1] ?? ""}${alt}`);
}

export const keys = new Map<string, Schedule>();
for (const s of ["G", "H", "H1", "X"] as Schedule[]) {
  for (const name of lists[s]) {
    for (const part of name.split(/\s+and\s+|,|;/).flatMap(splitAlternatives)) {
      let k = canonicalSalt(part.replace(/\(.*?\)/g, " ").replace(/\binjection\b/gi, " "));
      k = k.split(" ").map((w) => TYPOS[w] ?? w).join(" ");
      // a leading locant or stereo prefix isn't part of how products name it: "5-Fluorouracil", "D-Penicillamine"
      k = k.replace(/^(?:\d+|d) (?=[a-z]{4})/, "");
      // a key must name a substance: "sodium" (left from "Sodium and meglumine iothalamates") or "all types" (from
      // "Insulin, all types") would otherwise make ORS's sodium chloride "Schedule H"
      if (k.length < 4 || k.split(" ").every((w) => GENERIC_WORDS.has(w))) continue;
      const had = keys.get(k);
      if (!had || RANK[s] > RANK[had]) keys.set(k, s);
    }
  }
}
// hydroxychloroquine: sold under Schedule H1 conditions by a Section 26B order (G.S.R. 219(E), 2020)
keys.set("hydroxychloroquine", "H1");
// Schedule H Note 4: preparations of steroids or hydroquinone for topical or external use are covered by Schedule H
if (!keys.has("hydroquinone")) keys.set("hydroquinone", "H");

/** Schedule H class entries, recognised by the drug-name patterns of their members. */
const ANTIBIOTIC = /(cillin|mycin|micin|cycline|floxacin|^cef|^ceph|penem|bactam|^sulfa|sulfameth|trimethoprim|linezolid|vancomycin|teicoplanin|colistin|polymyxin|nitrofurantoin|fosfomycin|clavulan|rifa(mpicin|ximin)|fusidic|mupirocin|chloramphenicol|tigecycline|aztreonam|^amikacin|^framycetin|^bacitracin|^gramicidin|^ozenoxacin|^retapamulin|^natamycin)/;
const CORTICOSTEROID = /(sone$|solone|olone$|^budesonide|^fluticasone|^beclomet|^mometasone|^clobetasol|^ciclesonide|cortisone|^cortisol|^hydrocortisone|^deflazacort|^triamcinolone|^fluocinolone|^fluocinonide|^halobetasol|^desonide|^loteprednol|^difluprednate|^fluorometholone|^flunisolide|^halcinonide|^rimexolone)/;

function forSalt(salt: string): { schedule: Schedule; byClass?: "antibiotic" | "corticosteroid"; variantOf?: string } | null {
  const s = salt.toLowerCase();
  const listed = SALT_VARIANTS[s];
  const listedSchedule = listed ? keys.get(listed) : undefined;
  if (listed && listedSchedule) return { schedule: listedSchedule, variantOf: listed };
  // the exact name, else every listed name it starts with (or that starts with it): the strictest of those counts
  // ("insulin glargine": "Insulin, all types" is G, but no stricter entry names it)
  const exact = keys.get(s);
  if (exact) return { schedule: exact };
  const partial = [...keys.entries()].filter(([k]) => s.startsWith(k + " ") || k.startsWith(s + " ")).map(([, v]) => v);
  if (partial.length) return { schedule: partial.reduce((a, b) => (RANK[b] > RANK[a] ? b : a)) };
  // a long name one letter off a listed one is the same substance spelt differently
  if (s.length >= 8) {
    for (const [k, v] of keys) if (Math.abs(k.length - s.length) <= 1 && editDistance(k, s, 1) <= 1) return { schedule: v };
  }
  const first = s.split(" ")[0];
  if (ANTIBIOTIC.test(first)) return { schedule: "H", byClass: "antibiotic" };
  if (CORTICOSTEROID.test(first)) return { schedule: "H", byClass: "corticosteroid" };
  return null;
}

const INJECTED: Form[] = ["injection", "infusion"];
const EXTERNAL: Form[] = ["cream", "gel", "ointment", "lotion", "shampoo", "drops", "spray", "mouthwash"];

/** The strictest schedule among a medicine's ingredients, with the external-use exemption applied. */
export function scheduleFor(salts: string[], form: Form): ScheduleInfo {
  const found = salts.map((s) => ({ salt: s, hit: forSalt(s) })).filter((x) => x.hit) as { salt: string; hit: NonNullable<ReturnType<typeof forSalt>> }[];
  if (found.length === 0) return INJECTED.includes(form) ? { kind: "injection" } : { kind: "unlisted" };
  const top = found.reduce((a, b) => (RANK[b.hit.schedule] > RANK[a.hit.schedule] ? b : a));
  const sameTop = found.filter((x) => x.hit.schedule === top.hit.schedule).map((x) => x.salt);
  // injections, and biologicals such as insulin and vaccines (Schedules C and C(1)), are given on a doctor's
  // prescription even where a schedule lists them only as G (insulin) or not by name
  if (INJECTED.includes(form) && RANK[top.hit.schedule] < RANK.H) return { kind: "injection" };
  // creams, gels and drops for external use are exempt from H and G (Schedule H Note 2), EXCEPT eye, ear and nose
  // preparations containing antibiotics and/or steroids (Note 2), and topical steroids and hydroquinone (Note 4).
  // Skin antibiotics are also kept covered here until a pharmacist confirms the Note 2 exemption for them (F-18).
  // H1 and X have no such exemption.
  if (EXTERNAL.includes(form) && (top.hit.schedule === "H" || top.hit.schedule === "G")) {
    // any antibiotic or steroid, whether named on the list or recognised by class, keeps the preparation covered
    const stillCovered = salts.some((s) => ANTIBIOTIC.test(s.split(" ")[0]) || CORTICOSTEROID.test(s.split(" ")[0]) || s.startsWith("hydroquinone"));
    if (!stillCovered) return { kind: "external-exempt", schedule: top.hit.schedule, salts: sameTop };
  }
  return { kind: "scheduled", schedule: top.hit.schedule, byClass: top.hit.byClass, salts: sameTop, ...(top.hit.variantOf ? { variantOf: top.hit.variantOf } : {}) };
}
