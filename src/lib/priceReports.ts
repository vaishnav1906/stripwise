// "Bought this recently? Share the price." For now reports are kept ONLY on this device (localStorage), behind a
// small interface so a shared store (Upstash, Neon ...) can be added later without changing the screens.
// No accounts, no IP addresses, no cookies. A report holds the medicine, the store, the price and (optionally) a
// PIN code or city the person chooses to type.

export const REPORT_STORES = [
  "Local Chemist", "Wellness Forever", "PharmEasy", "Tata 1mg", "Apollo Pharmacy", "Netmeds", "Jan Aushadhi", "DavaIndia", "Zeelab", "Other",
] as const;
export type ReportStore = (typeof REPORT_STORES)[number];

export type CommunityPriceReport = {
  id: string;
  sku_id: string;
  brand_name: string;
  store_name: ReportStore;
  city_or_pincode?: string;
  pack_size: number;
  price_paid_inr: number;
  unit_price_inr: number;
  reported_at: string;
};

export type NewReport = Omit<CommunityPriceReport, "id" | "unit_price_inr" | "reported_at">;

export type ValidationResult = { ok: true; report: CommunityPriceReport } | { ok: false; error: string };

/**
 * Checks a report against the medicine's listed price per unit. A price above 115% of MRP, or below 5% of it, is
 * almost certainly a typo or a different pack, so it is refused rather than allowed to skew the median.
 */
export function validateReport(input: NewReport, listedUnitPrice: number | null, now = new Date()): ValidationResult {
  const price = Number(input.price_paid_inr);
  const pack = Number(input.pack_size);
  if (!REPORT_STORES.includes(input.store_name)) return { ok: false, error: "Choose where you bought it." };
  if (!Number.isFinite(price) || price <= 0) return { ok: false, error: "Enter the price you paid, more than ₹0." };
  if (!Number.isInteger(pack) || pack < 1 || pack > 1000) return { ok: false, error: "Enter how many tablets (or ml) were in the pack." };
  const unit = Math.round((price / pack) * 10000) / 10000;
  if (listedUnitPrice !== null && listedUnitPrice > 0) {
    if (unit > listedUnitPrice * 1.15) return { ok: false, error: "That's more than 15% above the printed MRP. Please check the price and pack size." };
    if (unit < listedUnitPrice * 0.05) return { ok: false, error: "That's less than 5% of the MRP. Please check the price and pack size." };
  }
  const place = input.city_or_pincode?.trim();
  if (place && !/^(?:[1-9]\d{5}|[\p{L} .'-]{2,40})$/u.test(place)) return { ok: false, error: "Enter a 6-digit PIN code or a city name, or leave it empty." };
  return {
    ok: true,
    report: {
      id: `${now.getTime().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
      sku_id: String(input.sku_id).slice(0, 40),
      brand_name: String(input.brand_name).slice(0, 120),
      store_name: input.store_name,
      ...(place ? { city_or_pincode: place } : {}),
      pack_size: pack,
      price_paid_inr: Math.round(price * 100) / 100,
      unit_price_inr: unit,
      reported_at: now.toISOString(),
    },
  };
}

export type StoreAggregate = { store: ReportStore; medianUnitPrice: number; count: number; lastReportedAt: string };

/** Median price per unit per store over the last `days` days. */
export function aggregate(reports: CommunityPriceReport[], skuId: string, now = new Date(), days = 30): StoreAggregate[] {
  const since = now.getTime() - days * 86_400_000;
  const byStore = new Map<ReportStore, CommunityPriceReport[]>();
  for (const r of reports) {
    if (r.sku_id !== skuId || Date.parse(r.reported_at) < since) continue;
    byStore.set(r.store_name, [...(byStore.get(r.store_name) ?? []), r]);
  }
  return [...byStore.entries()].map(([store, list]) => {
    const prices = list.map((r) => r.unit_price_inr).sort((a, b) => a - b);
    const mid = prices.length >> 1;
    const median = prices.length % 2 ? prices[mid] : (prices[mid - 1] + prices[mid]) / 2;
    return {
      store,
      medianUnitPrice: Math.round(median * 10000) / 10000,
      count: list.length,
      lastReportedAt: list.map((r) => r.reported_at).sort().at(-1)!,
    };
  });
}

/** Where reports live. Today: this device. Later: a shared database with the same contract. */
export interface PriceReportStore {
  add(input: NewReport, listedUnitPrice: number | null): Promise<ValidationResult>;
  list(skuId: string): Promise<CommunityPriceReport[]>;
  aggregate(skuId: string, now?: Date): Promise<StoreAggregate[]>;
  remove(id: string): Promise<void>;
}

const KEY = "stripwise.prices.v1";
const MAX = 500;

type StorageLike = Pick<Storage, "getItem" | "setItem">;

export class LocalPriceReportStore implements PriceReportStore {
  private storage: StorageLike;

  constructor(storage: StorageLike = window.localStorage) {
    this.storage = storage;
  }

  private read(): CommunityPriceReport[] {
    try {
      const list = JSON.parse(this.storage.getItem(KEY) ?? "[]");
      return Array.isArray(list) ? list.filter((r) => r && typeof r.sku_id === "string" && typeof r.unit_price_inr === "number") : [];
    } catch {
      return [];
    }
  }

  private write(list: CommunityPriceReport[]) {
    this.storage.setItem(KEY, JSON.stringify(list.slice(-MAX)));
    if (typeof window !== "undefined") window.dispatchEvent(new Event("stripwise-prices"));
  }

  async add(input: NewReport, listedUnitPrice: number | null) {
    const result = validateReport(input, listedUnitPrice);
    if (result.ok) this.write([...this.read(), result.report]);
    return result;
  }

  async all() {
    return this.read();
  }

  async list(skuId: string) {
    return this.read().filter((r) => r.sku_id === skuId);
  }

  async aggregate(skuId: string, now = new Date()) {
    return aggregate(this.read(), skuId, now);
  }

  async remove(id: string) {
    this.write(this.read().filter((r) => r.id !== id));
  }
}
