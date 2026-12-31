import type { Flag, Parsed } from "./types";

/**
 * Medicines where small differences between brands can matter, so changing brand should be a doctor's or
 * pharmacist's decision. This list is illustrative and NOT exhaustive: a missing medicine is not a green light.
 */
export const NARROW_THERAPEUTIC_INDEX = new Set([
  "warfarin", "levothyroxine", "phenytoin", "carbamazepine", "digoxin", "lithium", "tacrolimus", "cyclosporine",
  "theophylline", "sodium valproate", "valproate", "valproic acid",
]);

/** Any insulin (soluble, isophane, glargine ...), but not an insulin syringe, pen or cooling case. A change of insulin brand is for a doctor to
 *  make. Added in QA batch 6B by the developer; waits for a pharmacist (G9 in the review package). */
export const isInsulin = (salt: string): boolean => /\binsulin\b/.test(salt) && !/\b(?:syringe|needle|pen|case)\b/.test(salt);

/** "warfarin sodium" and "sodium valproate" count, "warfarin" alone counts, "metformin" does not. */
export function isNarrowTherapeuticIndex(salt: string): boolean {
  if (isInsulin(salt)) return true;
  for (const s of NARROW_THERAPEUTIC_INDEX) {
    if (salt === s || salt.startsWith(`${s} `) || salt.endsWith(` ${s}`)) return true;
  }
  return false;
}

export function flagsFor(p: Parsed, mrp: number): Flag[] {
  const flags: Flag[] = [];
  if (p.components.some((c) => isNarrowTherapeuticIndex(c.salt))) {
    flags.push({
      kind: "nti",
      text: "Ask your doctor or pharmacist before changing the brand of this medicine. Small differences can matter.",
    });
  }
  if (p.release === "sustained") {
    flags.push({ kind: "sustained", text: "Slow-release medicine: never swap it for an ordinary tablet of the same salt." });
  }
  if (p.release === "delayed") {
    flags.push({ kind: "delayed", text: "Gastro-resistant (enteric-coated): don't crush or chew it, and don't swap it for an ordinary tablet." });
  }
  if (p.form === "injection" || p.form === "infusion") {
    flags.push({ kind: "injection", text: "An injection: it should be given by a health professional." });
  }
  if (p.components.length > 1) {
    flags.push({ kind: "combination", text: "A combination: only the same combination and strengths are equivalent." });
  }
  if (!(mrp > 0)) {
    flags.push({ kind: "no-price", text: "The official list says this price is still being processed, so there is no price to compare." });
  }
  return flags;
}
