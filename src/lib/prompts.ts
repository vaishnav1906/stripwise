// The "Not sure? Check it yourself" helpers: a ready-made question for any AI, and short Google searches.
// Nothing personal ever goes into these, only medicine facts.
import { describeComposition } from "./normalise";
import { rupeesShort } from "./money";
import type { Medicine } from "./types";

export type PromptFacts = {
  /** What the person has, e.g. "Pan 40" or "Pantoprazole 40 mg tablet" */
  have: string;
  havePack?: string;
  havePrice?: number;
  /** The official generic we think is the same */
  medicine?: Medicine;
  asOf?: string;
};

export function buildPrompt(f: PromptFacts): string {
  const lines: string[] = [
    "Please double-check this medicine information using official sources",
    "(for India: CDSCO, NPPA, Jan Aushadhi / PMBI) and tell me where you are unsure.",
    "",
  ];
  const have = [f.have, f.havePack, f.havePrice ? `price ${rupeesShort(f.havePrice)}` : ""].filter(Boolean).join(", ");
  lines.push(`I have: ${have}.`);
  if (f.medicine) {
    const m = f.medicine;
    const price = m.mrp > 0 ? `, ${rupeesShort(m.mrp)} for ${m.unitSize}` : "";
    lines.push(
      `Possible same-composition alternative: ${m.name}${price} (source: Jan Aushadhi official list${f.asOf ? `, as of ${f.asOf}` : ""}).`,
    );
  }
  lines.push(
    "",
    "1. Do both contain the same active ingredient, strength and form?",
    "2. Is there any difference that matters (slow-release, combinations, salt form)?",
    "3. Is this a medicine where switching needs a doctor's or pharmacist's approval?",
    "4. Are the prices plausible? Is there an official ceiling price?",
    "",
    "Do not give dosage advice. If you are not sure, say so and tell me what to ask my pharmacist.",
  );
  return lines.join("\n");
}

export function buildNotFoundPrompt(query: string): string {
  return [
    "Please help me identify a medicine using official sources (for India: CDSCO, NPPA, Jan Aushadhi / PMBI).",
    "",
    `I searched for "${query}" and it was not in my list.`,
    "",
    "1. What are its active ingredients and strengths (the salt composition)?",
    "2. What form is it (tablet, capsule, syrup, injection)?",
    "3. Is there a cheaper generic with the same salt, strength and form, for example from Jan Aushadhi?",
    "4. Is this a medicine where switching brands needs a doctor's or pharmacist's approval?",
    "",
    "Do not give dosage advice. If you are not sure, say so and tell me what to ask my pharmacist.",
  ].join("\n");
}

export function googleUrl(query: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
}

/** 2-3 word searches that find the composition and the official price. */
export function notFoundSearches(query: string): string[] {
  const q = query.trim().replace(/\s+/g, " ");
  return [`${q} composition`, `${q} generic alternative`, `${q} Jan Aushadhi`];
}

export function medicineSearches(m: Medicine): string[] {
  const salts = m.parsed.components.map((c) => c.salt).join(" ");
  return [`${describeComposition(m.parsed)} price`, `${salts} Jan Aushadhi`, `${salts} ceiling price NPPA`];
}

/** Copy to the clipboard; falls back for browsers that block the modern API. Returns whether it worked. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
