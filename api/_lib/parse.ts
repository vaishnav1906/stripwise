// Pure text helpers for reading a pharmacy's pages. No network here, so they are easy to test with real page text.

const toNumber = (s: string | undefined): number | undefined => {
  if (!s) return undefined;
  const n = Number(s.replace(/,/g, ""));
  return Number.isFinite(n) ? n : undefined;
};

export type SearchCard = { name: string; pack?: string; listedPrice?: number; listedPerUnit?: number; mrp?: number };

/**
 * One search result card as plain text, e.g.
 *   "Add Rx 15 Tablet Strip PAN 40 Tablet 15's Acidity • Heartburn Extra 18% off coupons ₹192.50 (₹12.83/unit)"
 */
export function parseSearchCard(text: string): SearchCard | null {
  const t = text.replace(/\s+/g, " ").trim();
  const name = t.match(/(?:Strip|Bottle|Vial|Tube|Pack|Sachet|Box|Ampoule|Injection)\s+(.+?'s)(?=\s|$)/i)?.[1]?.trim()
    ?? t.match(/([A-Z][\w .+\-/]*?\b(?:Tablet|Capsule|Syrup|Suspension|Injection|Drops|Cream|Gel|Ointment|Lotion|Solution|Powder|Sachet)[\w .+\-/]*?'s)/)?.[1]?.trim();
  if (!name) return null;
  const pack = t.match(/(\d+(?:\.\d+)?\s*(?:Tablet|Capsule|Ml|Gm|G|Vial|Sachet|Ampoule)s?(?:\s+(?:Strip|Bottle|Tube|Pack|Box))?)/i)?.[1];
  const priced = t.match(/₹\s*([\d,]+(?:\.\d+)?)\s*\(\s*₹\s*([\d.]+)\s*\/\s*unit\s*\)/i);
  const mrp = toNumber(t.match(/MRP\s*₹\s*([\d,]+(?:\.\d+)?)/i)?.[1]);
  return {
    name,
    pack,
    listedPrice: toNumber(priced?.[1]),
    listedPerUnit: toNumber(priced?.[2]),
    mrp,
  };
}

/** The composition printed on a product page: "Composition\n\nPANTOPRAZOLE-40MG\n\nManufacturer/Marketer ..." */
export function parseComposition(pageText: string): string | null {
  const m = pageText.match(/(?:Salt\s+)?Composition\s*[:\n]+\s*([^\n]{2,200})/i);
  const value = m?.[1]?.replace(/\s+/g, " ").trim();
  if (!value || /^(manufacturer|marketer|consume|expires)/i.test(value)) return null;
  return value;
}

/** Signs that a site is refusing automated visitors, so we stop instead of trying to get around it. */
export function looksBlocked(status: number | null, title: string, text: string): boolean {
  if (status !== null && [401, 403, 429, 503].includes(status)) return true;
  const sample = `${title}\n${text.slice(0, 1500)}`;
  return /captcha|access denied|unusual traffic|verify you are (?:a )?human|are you a robot|request blocked|too many requests|bot detection|security check/i.test(sample);
}

/** Only letters, digits and a few separators, 2 to 60 characters: what a medicine name can look like. */
export function cleanQuery(q: unknown): string | null {
  if (typeof q !== "string") return null;
  const s = q.replace(/\s+/g, " ").trim();
  if (s.length < 2 || s.length > 60) return null;
  if (!/^[\p{L}\p{N} .+\-'%/&]+$/u.test(s)) return null;
  if (s.includes("..") || s.startsWith("/")) return null; // nothing that looks like a path
  return s;
}

/** A MedPlus product page: "Composition\n\nParacetamol 650 MG", "15 Units/pack", "MRP32.28". */
export function parseMedplusProduct(pageText: string): { composition?: string; pack?: string; packQty?: number; mrp?: number } {
  const composition = parseComposition(pageText) ?? undefined;
  const units = pageText.match(/(\d{1,4})\s*(?:units?|tablets?|capsules?)\s*\/\s*pack/i);
  const mrp = pageText.match(/\bMRP\s*(?:Rs\.?|₹)?\s*(\d{1,5}(?:\.\d{1,2})?)/i);
  const packQty = units ? Number(units[1]) : undefined;
  return {
    composition,
    pack: units ? `${units[1]} units/pack` : undefined,
    packQty,
    mrp: mrp ? Number(mrp[1]) : undefined,
  };
}
