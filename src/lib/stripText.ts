// Picks the useful facts out of the messy text read from a photo of a strip: the composition, the printed price, the
// pack size and the brand name. Real strips read badly (embossed foil, glare, curves, text printed sideways), so:
//   - salt names are corrected against the salts we know ("AtopsStatin" -> atorvastatin);
//   - only lines with a recognised salt AND a strength count, and junk after the strength is dropped;
//   - strips repeat their text, so the reading seen most often wins;
//   - everything is a SUGGESTION the person confirms before anything is matched.
import { describeComposition, findStrengths, formatStrength, FORMS, parseMedicine } from "./normalise";
import type { Form } from "./types";

export type StripGuess = {
  composition: string;
  form: Form | null;
  price: number | null;
  packQty: number | null;
  /** Words that may be the brand name (to look up in the brand index), most likely first */
  brandWords: string[];
};

const NOISE = /\b(batch|b\.?\s?no|mfg|mfd|exp|expiry|manufactured|marketed|licen[cs]e|lic\.?\s?no|store|keep|schedule|warning|dosage|physician|prescription|reach of children)\b/i;

// ---------------------------------------------------------------- fuzzy salt names

/** Edit distance (Levenshtein), stopping early once it exceeds `max`. */
export function editDistance(a: string, b: string, max = 99): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

export type SaltVocabulary = { words: Set<string>; byLength: Map<number, string[]> };

/** Every word (5+ letters) of the salt names we know, e.g. from the official list's parsed components. */
/** Ordinary label words that slip into a few official names: never treated as salts */
const NOT_SALT = new Set([
  "contains", "contain", "tablet", "tablets", "capsule", "capsules", "equivalent", "coated", "release", "released", "prolonged",
  "extended", "sustained", "modified", "delayed", "resistant", "gastro", "dispersible", "chewable", "syrup", "suspension",
  "solution", "injection", "infusion", "drops", "cream", "ointment", "lotion", "powder", "sachet", "granules", "spray",
  "inhaler", "excipients", "colour", "flavour", "flavoured", "water", "sugar", "base", "plain", "strip", "bottle", "oral",
  "product", "products", "authenticity", "registered", "manufactured", "temperature", "moisture", "physician", "directed",
]);

export function saltVocabulary(saltNames: Iterable<string>): SaltVocabulary {
  const words = new Set<string>();
  for (const name of saltNames) for (const w of name.toLowerCase().split(/[^a-z]+/)) if (w.length >= 5 && !NOT_SALT.has(w)) words.add(w);
  const byLength = new Map<number, string[]>();
  for (const w of words) byLength.set(w.length, [...(byLength.get(w.length) ?? []), w]);
  return { words, byLength };
}

/** The known salt word closest to an OCR'd word, if it is close enough to be the same word misread. */
export function correctWord(word: string, vocab: SaltVocabulary): string | null {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (w.length < 5) return null;
  if (vocab.words.has(w)) return w;
  const max = Math.max(1, Math.floor(w.length * 0.3));
  let best: string | null = null;
  let bestD = max + 1;
  let tie = false;
  for (let len = w.length - max; len <= w.length + max; len++) {
    for (const cand of vocab.byLength.get(len) ?? []) {
      const d = editDistance(w, cand, max);
      if (d < bestD) {
        best = cand;
        bestD = d;
        tie = false;
      } else if (d === bestD && cand !== best) tie = true;
    }
  }
  return best && !tie ? best : null; // two equally close salts: don't guess
}

/**
 * Replaces misread salt words in a line ("AtopsStatin Calcigrer" -> "atorvastatin calcium") and joins words split by
 * the reader ("Ator yastatin:" -> "atorvastatin"). `from` is the text starting at the first recognised salt, so junk
 * read before it ("…tablet zoptains: CHR ERIRTECeTP") is left behind.
 */
export function correctLine(line: string, vocab: SaltVocabulary): { text: string; salts: number; from: string } {
  const tokens = line.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let salts = 0;
  let first = -1;
  for (let i = 0; i < tokens.length; i++) {
    const one = correctWord(tokens[i], vocab);
    // "Ator astain" -> "atorvastatin": try the word joined with the next one
    const next = tokens[i + 1]?.replace(/[:;,.]+$/, "");
    const two = next && /^[a-z]+$/i.test(next) && /^[a-z]+$/i.test(tokens[i]) ? correctWord(tokens[i] + next, vocab) : null;
    if (two && (!one || two.length > one.length)) {
      if (first < 0) first = out.length;
      out.push(two + (tokens[i + 1].match(/[:;,.]+$/)?.[0] ?? ""));
      salts++;
      i++;
    } else if (one) {
      if (first < 0) first = out.length;
      out.push(one);
      salts++;
    } else out.push(tokens[i]);
  }
  return { text: out.join(" "), salts, from: first < 0 ? "" : out.slice(first).join(" ") };
}

// ---------------------------------------------------------------- price, pack, brand

/** The M.R.P. printed on the strip, e.g. "M.R.P. Rs. 30.00 per strip"; else a rupee-style amount printed twice or more. */
export function findPrice(text: string): number | null {
  const t = text.replace(/\s+/g, " ");
  const m =
    t.match(/m\.?\s?r\.?\s?p\.?\s*[:.]?\s*(?:rs\.?|inr|₹|r\.?s\.?)?\s*[:.]?\s*(\d{1,5}(?:\.\d{1,2})?)/i) ??
    // without a clear M.R.P. label, a rupee amount must look like a price ("Rs. 80.14"), not OCR noise ("Rs 3")
    t.match(/(?:rs\.?|₹)\s*(\d{1,5}\.\d{2})/i);
  const ok = (v: number) => Number.isFinite(v) && v > 0 && v < 100000;
  if (m && ok(Number(m[1]))) return Number(m[1]);
  // the label may be unreadable ("₹" often comes out as a stray symbol), but strips print the price more than once
  const counts = new Map<string, number>();
  for (const a of t.matchAll(/(?<![\d./-])(\d{1,4}\.\d{2})(?![\d/])/g)) counts.set(a[1], (counts.get(a[1]) ?? 0) + 1);
  const repeated = [...counts.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1])[0];
  return repeated && ok(Number(repeated[0])) ? Number(repeated[0]) : null;
}

/** "10 tablets", "strip of 15", "15's", "15T" (pharmacy stickers) */
export function findPackQty(text: string): number | null {
  const m =
    text.match(/(\d{1,3})\s*(?:tablets?|tabs?|capsules?|caps?)\b/i) ??
    text.match(/strip\s+of\s+(\d{1,3})\b/i) ??
    text.match(/\b(\d{1,3})\s*[’']s\b/i) ??
    text.match(/[mM][gG]\s+(\d{1,3})\s*T\b/);
  const v = m ? Number(m[1]) : NaN;
  return Number.isFinite(v) && v > 0 && v <= 500 ? v : null;
}

const NOT_BRAND = new Set([
  "tablet", "tablets", "capsule", "capsules", "schedule", "caution", "prescription", "drug", "scan", "code", "check", "product",
  "authenticity", "manufactured", "india", "each", "film", "coated", "contains", "excipients", "colour", "color", "dosage",
  "store", "registered", "trade", "mark", "batch", "room", "floor", "plot", "road", "mumbai", "directed", "physician", "retail",
  "without", "medical", "practitioner", "temperature", "protected", "light", "moisture", "industries", "pharmaceutical",
  "pharmaceuticals", "limited", "private", "titanium", "dioxide", "equivalent", "strip", "galax",
]);

/**
 * Brand-name candidates: capitalised words (4+ letters) that aren't salts or common label words, most likely first.
 * A word followed by a strength ("STORVAS 10MG", "Pan 40") is very likely the brand; all-caps words count a little extra.
 */
export function findBrandWords(text: string, vocab?: SaltVocabulary): string[] {
  const counts = new Map<string, number>();
  for (const m of text.matchAll(/\b([A-Z][A-Za-z]{3,14})\b(\s*\d{1,4}(?:\.\d+)?\s*(?:[mM][gG]|[mM][cC][gG])?\b)?/g)) {
    const w = m[1].toLowerCase();
    if (NOT_BRAND.has(w) || vocab?.words.has(w) || (vocab && correctWord(w, vocab))) continue;
    const score = (m[2] ? 5 : 1) + (m[1] === m[1].toUpperCase() ? 1 : 0);
    counts.set(w, (counts.get(w) ?? 0) + score);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([w]) => w);
}

// ---------------------------------------------------------------- composition

const cleanLine = (raw: string) =>
  raw.replace(/[|_~=•·“”"©®�]+/g, " ").replace(/\.{2,}/g, " ").replace(/\s+/g, " ").trim();

/** Drops anything after the last strength ("equivalent to Atorvastatin: 10 mg aiBiici id ..." -> "... 10 mg"). */
function cutAfterStrength(line: string): string {
  const m = [...line.matchAll(/\d+(?:\.\d+)?\s*(?:mg|mcg|µg|g|iu|ml|%)(?:\s*\/\s*\d*\s*(?:ml|g))?(?:\s*w\/[wv])?/gi)];
  if (m.length === 0) return line;
  const last = m[m.length - 1];
  return line.slice(0, (last.index ?? 0) + last[0].length);
}

/** Lines that look like "Paracetamol IP 500 mg": with a vocabulary, they must contain a recognised salt. */
export function findCompositionLines(text: string, vocab?: SaltVocabulary): string[] {
  const lines = text.split(/\r?\n/).map(cleanLine).filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    // "Atorvastatin Calcium IP" / "equivalent to Atorvastatin 10 mg" printed on two lines: read them as one
    if (i + 1 < lines.length && /^[-\s]*(?:eq\w*|equiv\w*)\s+to\b/i.test(lines[i + 1]) && findStrengths(line).length === 0) {
      line = `${line} ${lines[i + 1]}`;
      i++;
    }
    if (line.length < 5 || NOISE.test(line) || /m\.?\s?r\.?\s?p/i.test(line)) continue;
    let text = line;
    if (vocab) {
      const c = correctLine(line, vocab);
      if (c.salts === 0) continue;
      text = c.from;
    } else if (!/[a-z]{4,}/i.test(line)) continue;
    if (findStrengths(text).length === 0) continue;
    // "Pantoprazole Sodium equivalent to Pantoprazole 40 mg": the strength belongs to what follows "equivalent (to)"
    const eq = text.match(/\b(?:equivalent|equiv\.?|eq\.?)\s*(?:to\b)?\s*:?\s*(.+)$/i);
    if (eq && findStrengths(eq[1]).length > 0) text = eq[1];
    const clean = cutAfterStrength(text.replace(/^.*?\bcontains?\s*:?/i, "")).replace(/^[\s\-:,.]+/, "").trim();
    if (clean.length >= 5 && !out.includes(clean)) out.push(clean);
  }
  return out.slice(0, 6);
}

/**
 * The form printed on a strip, by vote: photos of foil produce stray words ("Gel" out of noise), but the real form
 * is printed several times ("film coated tablet", "Atorvastatin Tablets", "per 15 Tablets"). Abbreviations ("tab",
 * "cap", "inj") don't count: they are too easy to produce by misreading. Tablets and capsules (nearly every strip)
 * win over another form unless that form is clearly printed more often.
 */
export function findStripForm(text: string): Form | null {
  const votes = new Map<Form, number>();
  for (const [re, form] of FORMS) {
    const g = new RegExp(re.source, "gi");
    for (const m of text.matchAll(g)) if (!/^\s*(?:tabs?|caps?|inj)\.?\s*$/i.test(m[0])) votes.set(form, (votes.get(form) ?? 0) + 1);
  }
  if (votes.size === 0) return null;
  const ranked = [...votes.entries()].sort((a, b) => b[1] - a[1]);
  const solid = ranked.find(([f]) => f === "tablet" || f === "capsule");
  if (solid && ranked[0][1] < solid[1] * 2) return solid[0];
  return ranked[0][0];
}

/**
 * Fallback for blurry photos where no line reads cleanly as "salt + strength": the salt read most often anywhere on
 * the strip ("Atorvastatin Tablet" is usually printed big, several times), with the strength from a line that starts
 * like that salt ("Ator IS; 10mg"). Single-ingredient only; the person still confirms it before anything is matched.
 */
export function saltAndNearbyStrength(text: string, vocab: SaltVocabulary, form: Form): string {
  const votes = new Map<string, number>();
  for (const line of text.split(/\r?\n/)) {
    if (NOISE.test(line)) continue;
    for (const tok of line.split(/[^A-Za-z]+/)) {
      const w = correctWord(tok, vocab);
      if (w) votes.set(w, (votes.get(w) ?? 0) + 1);
    }
  }
  // generic words that are part of many salt names ("calcium", "sodium", "hydrochloride") don't name a medicine
  const ranked = [...votes.entries()].filter(([w]) => !SALT_PARTS.has(w)).sort((a, b) => b[1] - a[1]);
  // the top few, in order: the first with a strength printed next to it wins
  for (const [salt] of ranked.slice(0, 3)) {
    const stem = salt.slice(0, 4);
    for (const line of text.split(/\r?\n/)) {
      if (NOISE.test(line) || !line.toLowerCase().split(/[^a-z]+/).some((w) => w.length >= 4 && w.startsWith(stem))) continue;
      const st = findStrengths(line)[0];
      if (!st) continue;
      const p = parseMedicine(`${salt} ${formatStrength(st)}`, form);
      if (p.components.length === 1 && p.components[0].strength) return describeComposition(p);
    }
  }
  return "";
}

const SALT_PARTS = new Set([
  "calcium", "sodium", "potassium", "magnesium", "hydrochloride", "hydrobromide", "sulphate", "sulfate", "phosphate",
  "acetate", "citrate", "maleate", "tartrate", "besylate", "besilate", "mesylate", "succinate", "fumarate", "bromide",
  "chloride", "acid", "oxide", "dioxide", "titanium", "trihydrate", "monohydrate", "dihydrate", "anhydrous", "hyclate",
]);

export function guessFromText(text: string, vocab?: SaltVocabulary): StripGuess {
  const lines = findCompositionLines(text, vocab);
  const form = findStripForm(text);
  let composition = lines.slice(0, 4).join(" + ");
  if (vocab && lines.length > 0) {
    // the same composition is usually printed several times: take the reading seen most often, written cleanly
    const votes = new Map<string, number>();
    for (const l of lines) {
      const p = parseMedicine(l, form ?? "tablet");
      if (p.components.length === 0 || p.components.some((c) => !c.strength)) continue;
      const d = describeComposition(p);
      votes.set(d, (votes.get(d) ?? 0) + 1);
    }
    const best = [...votes.entries()].sort((a, b) => b[1] - a[1])[0];
    if (best) composition = best[0];
  }
  if (vocab && !composition) composition = saltAndNearbyStrength(text, vocab, form ?? "tablet");
  return {
    composition,
    form,
    price: findPrice(text),
    packQty: findPackQty(text),
    brandWords: findBrandWords(text, vocab),
  };
}
