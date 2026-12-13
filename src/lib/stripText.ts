// Picks the useful facts out of the messy text read from a photo of a strip: the composition, the printed price, the
// pack size and the brand name. Real strips read badly (embossed foil, glare, curves, text printed sideways), so:
//   - salt names are corrected against the salts we know ("AtopsStatin" -> atorvastatin);
//   - only lines with a recognised salt AND a strength count, and junk after the strength is dropped;
//   - strips repeat their text, so the reading seen most often wins;
//   - everything is a SUGGESTION the person confirms before anything is matched.
import { describeComposition, findStrengths, formatStrength, FORMS, parseMedicine, SALT_SYNONYMS } from "./normalise";
import type { Form, Parsed } from "./types";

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

/** `known`: "salt|strength" pairs that exist in the official list ("atorvastatin|10 mg"), to sanity-check readings */
export type SaltVocabulary = { words: Set<string>; byLength: Map<number, string[]>; known?: Set<string> };

/** Every word (5+ letters) of the salt names we know, e.g. from the official list's parsed components. */
/** Ordinary label words that slip into a few official names: never treated as salts */
const NOT_SALT = new Set([
  "contains", "contain", "tablet", "tablets", "capsule", "capsules", "equivalent", "coated", "release", "released", "prolonged",
  "extended", "sustained", "modified", "delayed", "resistant", "gastro", "dispersible", "chewable", "syrup", "suspension",
  "solution", "injection", "infusion", "drops", "cream", "ointment", "lotion", "powder", "sachet", "granules", "spray",
  "inhaler", "excipients", "colour", "flavour", "flavoured", "water", "sugar", "base", "plain", "strip", "bottle", "oral",
  "product", "products", "authenticity", "registered", "manufactured", "temperature", "moisture", "physician", "directed",
]);

/** The vocabulary from the official list: every salt word, and every salt + strength it contains. */
export function catalogVocabulary(meds: { parsed: Parsed }[]): SaltVocabulary {
  const v = saltVocabulary(meds.flatMap((m) => m.parsed.components.map((c) => c.salt)));
  v.known = new Set(meds.flatMap((m) => m.parsed.components.filter((c) => c.strength).map((c) => `${c.salt}|${formatStrength(c.strength!)}`)));
  return v;
}

export function saltVocabulary(saltNames: Iterable<string>): SaltVocabulary {
  const words = new Set<string>();
  // label spellings ("thyroxine", "amoxycillin") and salt parts ("hydrochloride", "sodium") are words on strips too
  const all = [...saltNames, ...Object.keys(SALT_SYNONYMS), ...SALT_PARTS];
  // misspelt form words inside official names ("Tabelts") must never count as a salt
  const formLike = (w: string) => ["tablet", "tablets", "capsule", "capsules"].some((f) => editDistance(w, f, 2) <= 2);
  for (const name of all) {
    for (const w of name.toLowerCase().split(/[^a-z]+/)) {
      if ((w.length >= 5 || SALT_PARTS.has(w)) && !NOT_SALT.has(w) && !formLike(w)) words.add(w);
    }
  }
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
  "gastro", "resistant", "enteric", "prolonged", "release", "sustained", "extended", "controlled", "modified", "delayed",
  "uncoated", "hard", "gelatin", "pellets", "laboratories", "pharma", "abbott", "mankind", "alkem", "glenmark", "cipla",
  "lupin", "torrent", "zydus", "intas", "reddy", "sun", "micro", "labs", "usv", "glaxosmithkline", "pfizer", "sanofi",
  "for", "per", "and", "the", "with", "tab", "cap", "inj", "syrup", "chewable", "dispersible", "mrp", "incl", "taxes",
]);

/**
 * Brand-name candidates: capitalised words (4+ letters) that aren't salts or common label words, most likely first.
 * A word followed by a strength ("STORVAS 10MG", "Pan 40") is very likely the brand; all-caps words count a little extra.
 */
export function findBrandWords(text: string, vocab?: SaltVocabulary): string[] {
  const counts = new Map<string, number>();
  for (const m of text.matchAll(/\b([A-Z][A-Za-z]{2,14})\b(?:-[A-Za-z]{1,4})?(\s*-?\s*\d{1,4}(?:\.\d+)?\s*(?:[mM][gG]|[mM][cC][gG])?\b)?/g)) {
    const w = m[1].toLowerCase();
    // a brand's number: 2+ digits ("PAN 40", "Telma 40") or with a unit ("10MG"); a lone digit is usually noise
    const strong = !!m[2] && (/\d{2}/.test(m[2]) || /[mM][gG]|[mM][cC][gG]/.test(m[2]));
    // 3-letter names ("PAN 40") only when printed in capitals with such a number right after
    if (w.length === 3 && !(strong && m[1] === m[1].toUpperCase())) continue;
    if (NOT_BRAND.has(w) || vocab?.words.has(w) || (vocab && correctWord(w, vocab))) continue;
    const score = (strong ? 5 : 1) + (m[1] === m[1].toUpperCase() ? 1 : 0);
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
      // the strength printed right after the stem word (within a few words), and no "%" on a tablet
      const words = line.split(/\s+/);
      const at = words.findIndex((w) => w.toLowerCase().replace(/[^a-z]/g, "").startsWith(stem));
      const near = words.slice(at + 1, at + 5).join(" ");
      const st = findStrengths(near)[0];
      if (!st || (st.unit === "%" && !TOPICAL.has(form))) continue;
      const p = parseMedicine(`${salt} ${formatStrength(st)}`, form);
      const c = p.components[0];
      if (p.components.length !== 1 || !c.strength) continue;
      if (vocab.known && !vocab.known.has(`${c.salt}|${formatStrength(c.strength)}`)) continue; // must exist in the official list
      return describeComposition(p);
    }
  }
  return "";
}

const SALT_PARTS = new Set([
  "calcium", "sodium", "potassium", "magnesium", "hydrochloride", "hydrobromide", "sulphate", "sulfate", "phosphate",
  "acetate", "citrate", "maleate", "tartrate", "besylate", "besilate", "mesylate", "succinate", "fumarate", "bromide",
  "chloride", "acid", "oxide", "dioxide", "titanium", "trihydrate", "monohydrate", "dihydrate", "anhydrous", "hyclate",
]);

// ---------------------------------------------------------------- ingredients (salt + strength), across all lines

export type Ingredient = { salt: string; strength: string; count: number; first: number };

const FILLER = /^(?:ip|bp|usp|i\.p\.?|b\.p\.?|ph\.?|eur\.?|as|of|each|contains?|:|-|\.)$/i;
const EQUIV = /^(?:eq|eq\.|equivalent|equiv\.?|equivalent:|to)$/i;
const TOPICAL = new Set<Form>(["cream", "gel", "ointment", "lotion", "solution", "drops", "spray", "shampoo", "mouthwash"]);
const STRENGTH_AT = /^(\d{1,5}(?:\.\d{1,3})?)\s*(mg|mcg|µg|gm|g|iu|i\.u\.|ml|%)(?![a-z])/i;

/**
 * Every "salt (+ salt words) ... strength" pair printed on the strip, merged across lines: a combination's ingredients
 * are usually on different lines ("Amlodipine ... 5 mg", "Atenolol IP 50 mg"). Rules that keep misreads out:
 *   - the salt words must be recognised (misreadings corrected), and not only parts like "sodium";
 *   - the strength must follow within two stray words (OCR junk like "Tabelts" is skipped, nothing further);
 *   - "X Sodium equivalent to X 40 mg": the strength belongs to what follows "equivalent to";
 *   - percentages count only for creams, gels, drops and the like.
 */
export function findIngredients(text: string, vocab: SaltVocabulary, form: Form | null): Ingredient[] {
  const raw = text.split(/\r?\n/).map(cleanLine).filter(Boolean);
  // "Amlodipine Besilate IP" + "eq. to Amlodipine 5 mg" on two lines: read as one
  const lines: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    if (i + 1 < raw.length && /^[-\s]*(?:eq\b|eq\.|equiv|equivalent)/i.test(raw[i + 1]) && findStrengths(raw[i]).length === 0) {
      lines.push(`${raw[i]} ${raw[i + 1]}`);
      i++;
    } else lines.push(raw[i]);
  }
  const found = new Map<string, { display: string; strengths: Map<string, number>; count: number; first: number }>();
  let order = 0;
  for (const line of lines) {
    if (NOISE.test(line) || /m\.?\s?r\.?\s?p/i.test(line)) continue;
    const tokens = correctLine(line, vocab).text.split(/\s+/).filter(Boolean);
    let run: string[] = [];
    let gap = 0;
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const word = tok.toLowerCase().replace(/[^a-z]/g, "");
      const st = STRENGTH_AT.exec(tokens.slice(i).join(" "));
      if (st && run.length > 0) {
        const pct = st[2] === "%";
        if (!pct || (form && TOPICAL.has(form))) {
          if (run.some((w) => !SALT_PARTS.has(w))) {
            const p = parseMedicine(`${run.join(" ")} ${st[1]} ${st[2].toLowerCase()}`, form ?? "tablet");
            const c = p.components[0];
            if (p.components.length === 1 && c.strength) {
              const key = c.salt;
              const e = found.get(key) ?? { display: describeComposition({ ...p, components: [{ ...c, strength: undefined }] }), strengths: new Map(), count: 0, first: order++ };
              const s = formatStrength(c.strength);
              e.strengths.set(s, (e.strengths.get(s) ?? 0) + 1);
              e.count++;
              found.set(key, e);
            }
          }
        }
        run = [];
        gap = 0;
        continue;
      }
      if (EQUIV.test(tok)) {
        run = []; // the strength that follows belongs to what comes after "equivalent to"
        gap = 0;
      } else if (word && vocab.words.has(word)) {
        if (gap > 0) run = []; // a salt after stray words starts a new ingredient ("Amlodipine and Atenolol")
        run.push(word);
        gap = 0;
      } else if (FILLER.test(tok) || !word) {
        // "IP", ":" and the like don't break a run
      } else if (run.length > 0 && ++gap > 2) {
        run = [];
        gap = 0;
      }
    }
  }
  return [...found.entries()]
    // read only once, a salt + strength must be one that exists ("Renal 5000 mg" out of noise is dropped)
    .filter(([key, e]) => e.count >= 2 || !vocab.known || [...e.strengths.keys()].some((st) => vocab.known!.has(`${key}|${st}`)))
    .map(([, e]) => e)
    .map((e) => ({
      salt: e.display.replace(/\s+$/, ""),
      strength: [...e.strengths.entries()].sort((a, b) => b[1] - a[1])[0][0],
      count: e.count,
      first: e.first,
    }))
    .sort((a, b) => a.first - b.first);
}

/** Release type, only from words spelled out in full: two-letter codes ("PR", "ER") turn up in misread noise. */
export function findStripRelease(text: string): string {
  if (/\bgastro[\s-]*resistant\b|\benteric[\s-]*coated\b|\bdelayed[\s-]*release\b/i.test(text)) return "gastro-resistant";
  if (/\b(?:prolonged|sustained|extended|controlled|modified)[\s-]*release\b/i.test(text)) return "prolonged-release";
  if (/\bmouth[\s-]*dissolving\b|\borally[\s-]*disintegrating\b/i.test(text)) return "mouth dissolving";
  if (/\bdispersible\b/i.test(text)) return "dispersible";
  if (/\bchewable\b/i.test(text)) return "chewable";
  return "";
}

export function guessFromText(text: string, vocab?: SaltVocabulary): StripGuess {
  const form = findStripForm(text);
  if (vocab) {
    const parts = findIngredients(text, vocab, form).slice(0, 4);
    let composition = parts.map((p) => `${p.salt} ${p.strength}`).join(" + ");
    if (!composition) composition = saltAndNearbyStrength(text, vocab, form ?? "tablet");
    const release = findStripRelease(text);
    if (composition && release) composition += ` ${release}`;
    return { composition, form, price: findPrice(text), packQty: findPackQty(text), brandWords: findBrandWords(text, vocab) };
  }
  return guessFromTextPlain(text, form);
}

/** Without a vocabulary (tests, fallbacks): the line that looks most like a composition. */
function guessFromTextPlain(text: string, form: Form | null): StripGuess {
  return {
    composition: findCompositionLines(text).slice(0, 4).join(" + "),
    form,
    price: findPrice(text),
    packQty: findPackQty(text),
    brandWords: findBrandWords(text),
  };
}


/**
 * Brands of ONE composition whose name appears anywhere in what was read (Round 2, Stage 3, F-21). Only products
 * with exactly the composition read are given, so a match can name the wrong brand of the same medicine at worst,
 * never a different medicine. Every word read is tried, not only capitalised ones, so a brand printed in a stylised
 * heading or next to garbage is still found. A one-letter misread is allowed in names of 6+ letters. The price plays
 * no part. Best matches first: exact before misread, then the most words of the name read.
 */
export function brandsInText<P extends { source: string; name: string }>(
  text: string,
  products: P[],
  vocab?: SaltVocabulary,
  /** words read that are another brand's own name: never taken as a misread ("STORVAS" is Storvas, not Etorvas) */
  otherBrandWords?: Set<string>,
  /** filled with the words a one-letter misread match relied on, so the caller can check them */
  misreadWords?: Set<string>,
): P[] {
  // a piece of an ingredient's name ("torvas", "ator" from a split "Atorvastatin") is never a brand: it would name
  // another brand of the same medicine ("Torvas", "Ator 4U") from the composition line itself
  const saltWords = [...(vocab?.words ?? [])];
  const fragment = (tok: string) => saltWords.some((w) => w.length > tok.length && w.includes(tok));
  const all = new Set(text.toLowerCase().match(/[a-z][a-z0-9]{2,}/g) ?? []);
  // an ingredient's own name is never evidence of a brand either
  const tokens = new Set([...all].filter((tok) => !fragment(tok) && !vocab?.words.has(tok)));
  const upper = new Set((text.match(/\b[A-Z][A-Z0-9]{2,}\b/g) ?? []).map((w) => w.toLowerCase()));
  const scored: { p: P; score: number }[] = [];
  for (const p of products) {
    if (p.source === "pmbi") continue;
    const words = p.name.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    const first = words[0] ?? "";
    if (first.length < 3 || NOT_BRAND.has(first) || vocab?.words.has(first)) continue;
    // a brand named like its ingredient ("Etformin" for metformin) can't be told apart from a misread ingredient
    if (first.length > 3 && (fragment(first) || saltWords.some((w) => Math.abs(w.length - first.length) <= 1 && editDistance(w, first, 1) <= 1))) continue;
    let score = 0;
    // a 3-letter name ("PAN 40") needs capitals and its number, so a fragment of a salt name is allowed
    if (first.length === 3 ? all.has(first) : tokens.has(first)) score = first.length === 3 ? (upper.has(first) && words.slice(1).some((x) => /^\d+$/.test(x) && new RegExp(`\\b${x}\\b`).test(text)) ? 3 : 0) : 3;
    else if (first.length >= 6) {
      for (const tok of tokens) {
        if (otherBrandWords?.has(tok) || Math.abs(tok.length - first.length) > 1 || editDistance(tok, first, 1) > 1) continue;
        misreadWords?.add(tok);
        score = 2;
        break;
      }
    }
    if (!score) continue;
    const rest = words.slice(1).filter((x) => /^[a-z]{2,}$/.test(x) && !/^(mg|mcg|tablets?|capsules?|syrup|injection|suspension|cream|gel|drops?|ointment)$/.test(x));
    score += rest.filter((x) => tokens.has(x)).length * 0.5 - rest.filter((x) => !tokens.has(x)).length * 0.25;
    scored.push({ p, score });
  }
  scored.sort((a, b) => b.score - a.score);
  // two different brands read equally well: neither is offered
  const firstWord = (x: { p: P }) => x.p.name.toLowerCase().split(/[^a-z0-9]+/)[0];
  const rival = scored.find((x) => firstWord(x) !== firstWord(scored[0]));
  if (rival && rival.score === scored[0].score) return [];
  return scored.map((x) => x.p);
}
