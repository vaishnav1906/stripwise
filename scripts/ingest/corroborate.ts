// Checks a combination against the strengths printed in the product NAME, for catalogues that may have cut a
// three-ingredient medicine down to two ("Acenac SP 100mg/325mg/15mg Tablet" listed as aceclofenac + paracetamol).
import type { Parsed, Strength } from "../../src/lib/types";

export type Corroboration = "confirmed" | "truncated" | "unverified";

const toMg = (value: number, unit?: string) => (unit === "mcg" || unit === "µg" ? value / 1000 : unit === "g" || unit === "gm" ? value * 1000 : value);

/** "100mg/325mg/15mg", "5 mg/500 mg/5 mg", "10/20" in a name: the list of numbers, in mg where a unit is given. */
export function nameStrengthList(name: string): number[] | null {
  // drop per-volume parts first: "200mg/5ml" is one strength, not two
  const clean = name.toLowerCase().replace(/\s*\/\s*\d*(?:\.\d+)?\s*ml\b/g, " ");
  const m = clean.match(/\d+(?:\.\d+)?\s*(?:mcg|µg|mg|gm|g|iu)?(?:\s*\/\s*\d+(?:\.\d+)?\s*(?:mcg|µg|mg|gm|g|iu)?)+/);
  if (!m) return null;
  return m[0].split("/").map((part) => {
    const p = part.trim().match(/^(\d+(?:\.\d+)?)\s*(mcg|µg|mg|gm|g|iu)?$/);
    return p ? toMg(Number(p[1]), p[2]) : NaN;
  });
}

/** Standalone numbers in a name, outside any slash list ("Augmentin 625 Duo" -> [625]). */
function standaloneNumbers(name: string): number[] {
  const clean = name.toLowerCase().replace(/\d+(?:\.\d+)?\s*(?:mcg|µg|mg|gm|g|iu|ml)?(?:\s*\/\s*\d+(?:\.\d+)?\s*(?:mcg|µg|mg|gm|g|iu|ml)?)+/g, " ");
  return [...clean.matchAll(/(?<![\d.])(\d+(?:\.\d+)?)\s*(mcg|mg|gm|g)?(?![\d.])/g)].map((m) => toMg(Number(m[1]), m[2]));
}

const same = (a: number, b: number) => Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(a));
const mg = (s?: Strength) => (s ? toMg(s.value, s.unit) : NaN);

export function corroborate(name: string, parsed: Parsed): Corroboration {
  const parts = parsed.components;
  const listed = nameStrengthList(name);
  if (listed && listed.length > parts.length) return "truncated";
  const values = parts.map((c) => mg(c.strength));
  if (values.some((v) => !Number.isFinite(v))) return "unverified";
  if (listed && listed.length === parts.length && listed.every(Number.isFinite)) {
    const a = [...listed].sort((x, y) => x - y);
    const b = [...values].sort((x, y) => x - y);
    return a.every((v, i) => same(v, b[i])) ? "confirmed" : "unverified";
  }
  // "Augmentin 625": one number in the name that is the total of the parts
  const total = values.reduce((n, v) => n + v, 0);
  if (standaloneNumbers(name).some((n) => same(n, total))) return "confirmed";
  return "unverified";
}
