// The same brand is sometimes listed more than once: mostly as different packs, each with its own price (all shown),
// and in a few cases as an exact copy, down to the pack and the price (shown and counted once) (deep QA, D8).
type Listing = { name: string; manufacturer: string; unitSize: string; mrp: number };
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9.]/g, "");

/** "Zolent Forte 0.25 mg/20 mg Tablet" and "Zolent Forte 0.25mg/20mg Tablet": one maker, one pack, one price, one listing */
export const listingKey = (p: Listing) => `${plain(p.name)}|${plain(p.manufacturer)}|${p.unitSize.toLowerCase().replace(/\s+/g, " ")}|${p.mrp}`;

/** Leaves out exact copies, the first of each staying */
export function withoutCopies<T extends Listing>(list: T[]): T[] {
  const seen = new Set<string>();
  return list.filter((p) => !seen.has(listingKey(p)) && seen.add(listingKey(p)));
}
