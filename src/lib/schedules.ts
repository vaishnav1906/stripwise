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
  | { kind: "scheduled"; schedule: Schedule; byClass?: "antibiotic" | "corticosteroid"; salts: string[] }
  /** the ingredient is scheduled, but creams, gels and drops for external use are exempt (Schedule H Note 2, G Note) */
  | { kind: "external-exempt"; schedule: Schedule; salts: string[] }
  /** not named on H, H1, X or G: check the label */
  | { kind: "unlisted" };

type Lists = Record<Schedule, string[]> & { asOf: string };
const lists = raw as unknown as Lists;
export const SCHEDULES_AS_OF = lists.asOf;
export const SCHEDULES_SOURCE_URL = "https://cdsco.gov.in/opencms/resources/UploadCDSCOWeb/2022/drug_rules/Drugs%20Rules,%201945.pdf";

/** Spelling slips in the published schedule text (kept as printed in the source file). */
const TYPOS: Record<string, string> = { pantopiazole: "pantoprazole", aliopurinol: "allopurinol", cerdinir: "cefdinir", tniacetazone: "thiacetazone" };
const RANK: Record<Schedule, number> = { X: 4, H1: 3, H: 2, G: 1 };

const keys = new Map<string, Schedule>();
for (const s of ["G", "H", "H1", "X"] as Schedule[]) {
  for (const name of lists[s]) {
    for (const part of name.split(/\s+and\s+|,|;/)) {
      let k = canonicalSalt(part.replace(/\(.*?\)/g, " ").replace(/\binjection\b/gi, " "));
      k = k.split(" ").map((w) => TYPOS[w] ?? w).join(" ");
      if (k.length < 4) continue;
      const had = keys.get(k);
      if (!had || RANK[s] > RANK[had]) keys.set(k, s);
    }
  }
}
// hydroxychloroquine: sold under Schedule H1 conditions by a Section 26B order (G.S.R. 219(E), 2020)
keys.set("hydroxychloroquine", "H1");

/** Schedule H class entries, recognised by the drug-name patterns of their members. */
const ANTIBIOTIC = /(cillin|mycin|micin|cycline|floxacin|^cef|^ceph|penem|bactam|^sulfa|sulfameth|trimethoprim|linezolid|vancomycin|teicoplanin|colistin|polymyxin|nitrofurantoin|fosfomycin|clavulan|rifa(mpicin|ximin)|fusidic|mupirocin|chloramphenicol|tigecycline|aztreonam)/;
const CORTICOSTEROID = /(sone$|solone|olone$|^budesonide|^fluticasone|^beclomet|^mometasone|^clobetasol|^ciclesonide|cortisone|^cortisol|^hydrocortisone|^deflazacort|^triamcinolone|^fluocinolone|^fluocinonide|^halobetasol|^desonide)/;

function forSalt(salt: string): { schedule: Schedule; byClass?: "antibiotic" | "corticosteroid" } | null {
  const s = salt.toLowerCase();
  const direct = keys.get(s) ?? [...keys.entries()].find(([k]) => s.startsWith(k + " ") || k.startsWith(s + " "))?.[1];
  if (direct) return { schedule: direct };
  // a long name one letter off a listed one is the same substance spelt differently
  if (s.length >= 8) {
    for (const [k, v] of keys) if (Math.abs(k.length - s.length) <= 1 && editDistance(k, s, 1) <= 1) return { schedule: v };
  }
  const first = s.split(" ")[0];
  if (ANTIBIOTIC.test(first)) return { schedule: "H", byClass: "antibiotic" };
  if (CORTICOSTEROID.test(first)) return { schedule: "H", byClass: "corticosteroid" };
  return null;
}

const EXTERNAL: Form[] = ["cream", "gel", "ointment", "lotion", "shampoo", "drops", "spray", "mouthwash"];

/** The strictest schedule among a medicine's ingredients, with the external-use exemption applied. */
export function scheduleFor(salts: string[], form: Form): ScheduleInfo {
  const found = salts.map((s) => ({ salt: s, hit: forSalt(s) })).filter((x) => x.hit) as { salt: string; hit: NonNullable<ReturnType<typeof forSalt>> }[];
  if (found.length === 0) return { kind: "unlisted" };
  const top = found.reduce((a, b) => (RANK[b.hit.schedule] > RANK[a.hit.schedule] ? b : a));
  const sameTop = found.filter((x) => x.hit.schedule === top.hit.schedule).map((x) => x.salt);
  // creams, gels and drops for external use are exempt from H and G, EXCEPT antibiotics and steroids
  // (Schedule H Notes 2 and 4); H1 and X have no such exemption
  if (EXTERNAL.includes(form) && (top.hit.schedule === "H" || top.hit.schedule === "G")) {
    // any antibiotic or steroid, whether named on the list or recognised by class, keeps the preparation covered
    const stillCovered = salts.some((s) => ANTIBIOTIC.test(s.split(" ")[0]) || CORTICOSTEROID.test(s.split(" ")[0]));
    if (!stillCovered) return { kind: "external-exempt", schedule: top.hit.schedule, salts: sameTop };
  }
  return { kind: "scheduled", schedule: top.hit.schedule, byClass: top.hit.byClass, salts: sameTop };
}
