// Picks the useful facts out of the messy text read from a photo of a strip: the composition lines, the printed
// price and the pack size. Photos read badly (glare, curves), so everything here is a SUGGESTION the person confirms.
import { findForm, findStrengths } from "./normalise";
import type { Form } from "./types";

export type StripGuess = {
  composition: string;
  form: Form | null;
  price: number | null;
  packQty: number | null;
};

const NOISE = /\b(batch|b\.?\s?no|mfg|mfd|exp|expiry|manufactured|marketed|licen[cs]e|lic\.?\s?no|store|keep|schedule|warning|dosage|physician|prescription|reach of children)\b/i;

/** The M.R.P. printed on the strip, e.g. "M.R.P. Rs. 30.00 per strip". */
export function findPrice(text: string): number | null {
  const t = text.replace(/\s+/g, " ");
  const m =
    t.match(/m\.?\s?r\.?\s?p\.?\s*[:.]?\s*(?:rs\.?|inr|₹|r\.?s\.?)?\s*[:.]?\s*(\d{1,5}(?:\.\d{1,2})?)/i) ??
    t.match(/(?:rs\.?|₹)\s*(\d{1,5}(?:\.\d{1,2})?)/i);
  if (!m) return null;
  const v = Number(m[1]);
  return Number.isFinite(v) && v > 0 && v < 100000 ? v : null;
}

/** "10 tablets", "strip of 15", "15's" */
export function findPackQty(text: string): number | null {
  const m =
    text.match(/(\d{1,3})\s*(?:tablets?|tabs?|capsules?|caps?)\b/i) ??
    text.match(/strip\s+of\s+(\d{1,3})\b/i) ??
    text.match(/\b(\d{1,3})\s*[’']s\b/i);
  const v = m ? Number(m[1]) : NaN;
  return Number.isFinite(v) && v > 0 && v <= 500 ? v : null;
}

/** Lines that look like "Paracetamol IP 500 mg": a word of letters and a strength, not a date, batch or address. */
export function findCompositionLines(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw
      .replace(/[|_~=•·]+/g, " ")
      .replace(/\.{2,}/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (line.length < 5 || NOISE.test(line) || /m\.?\s?r\.?\s?p/i.test(line)) continue;
    if (!/[a-z]{4,}/i.test(line) || findStrengths(line).length === 0) continue;
    const clean = line.replace(/^each\s+(?:film[\s-]*coated\s+)?(?:tablet|capsule)\s+contains?\s*:?/i, "").trim();
    if (clean.length >= 5 && !out.includes(clean)) out.push(clean);
  }
  return out.slice(0, 4);
}

export function guessFromText(text: string): StripGuess {
  const lines = findCompositionLines(text);
  const form = findForm(text)?.form ?? null;
  return {
    composition: lines.join(" + "),
    form,
    price: findPrice(text),
    packQty: findPackQty(text),
  };
}
