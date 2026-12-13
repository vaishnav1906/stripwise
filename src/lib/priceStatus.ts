// What kind of price a product's figure is (Round 2, Stage 3, F-10). A price is never shown without one of these:
//   official    - the Jan Aushadhi (PMBI) official list, with its date
//   checked     - a brand price checked by hand on a named date
//   historical  - a listed price recorded in a dataset on a past date (the 2022 catalogue): not today's price
//   unavailable - no price in any source
// Community reports from shoppers are a fifth kind, "unverified", shown separately (see priceReports).
import type { Product } from "./shardTypes";
import { BRANDS_CREDIT } from "./sources";

export type PriceStatus = "official" | "checked" | "historical" | "unavailable";

export function priceStatus(p: Product): PriceStatus {
  if (!(p.mrp > 0)) return "unavailable";
  if (p.source === "pmbi") return "official";
  if (p.checkedAsOf) return "checked";
  return "historical";
}

/** "2026-12" style month of a product's price, or null when it has none */
export function priceMonth(p: Product, pmbiAsOf: string): string | null {
  const s = priceStatus(p);
  if (s === "unavailable") return null;
  if (s === "official") return pmbiAsOf.slice(0, 7);
  if (s === "checked") return (p.checkedAsOf ?? "").slice(0, 7);
  return BRANDS_CREDIT.asOf;
}

/** Same name and pack listed more than once in a source at different prices: the lowest and highest figures */
export function conflictingPrices(products: Product[]): Map<string, [number, number]> {
  const key = (p: Product) => `${p.source}|${p.name.toLowerCase().replace(/[^a-z0-9.]/g, "")}|${p.unitSize.toLowerCase().replace(/\s+/g, " ")}`;
  const by = new Map<string, Product[]>();
  for (const p of products) if (p.mrp > 0) by.set(key(p), [...(by.get(key(p)) ?? []), p]);
  const out = new Map<string, [number, number]>();
  for (const list of by.values()) {
    const prices = [...new Set(list.map((p) => p.mrp))].sort((a, b) => a - b);
    if (prices.length < 2) continue;
    for (const p of list) out.set(p.id, [prices[0], prices[prices.length - 1]]);
  }
  return out;
}
