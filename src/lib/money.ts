import type { PackUnit } from "./types";

const inr = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const inr2 = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const inrShort = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

/** ₹1,234.50 */
export function rupees(n: number): string {
  return `₹${inr.format(round2(n))}`;
}

/** Per-unit prices always show paise: ₹29.90 for 30 is ₹0.9967 a tablet, and "₹1" would look exact */
export const rupeesPerUnit = rupees;

/** How much less, in whole percent. "100% less" would mean free, so anything that still costs something is at most 99% */
export function percentLess(difference: number, from: number): number {
  const percent = Math.round((difference / from) * 100);
  return difference < from ? Math.min(99, percent) : percent;
}

/** ₹6 for whole rupees, otherwise always two decimals: ₹6.60 */
export function rupeesShort(n: number): string {
  const v = round2(n);
  return Number.isInteger(v) ? `₹${inrShort.format(v)}` : `₹${inr2.format(v)}`;
}

export const round2 = (n: number) => Math.round(n * 100) / 100;

const inr3 = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 3, maximumFractionDigits: 3 });

/** ₹0.91 per tablet, ₹1.70 per ml, ₹37.50 per vial: always two decimals, three only below ₹0.10 (₹0.045 per ml). */
export function perUnitText(perUnit: number | null, unit: PackUnit): string {
  if (perUnit === null) return "—";
  const text = perUnit > 0 && perUnit < 0.1 ? inr3.format(Math.round(perUnit * 1000) / 1000) : inr.format(round2(perUnit));
  return `₹${text} per ${unit}`;
}

export type Savings =
  | { kind: "saving"; yourPerUnit: number; perUnit: number; percent: number; perMonth: number | null; perYear: number | null }
  | { kind: "none"; yourPerUnit: number; difference: number };

/**
 * Compares what you pay with the official generic price, per tablet (or per ml ...), so different pack sizes are fair.
 * `perDay` is optional: how many tablets (or ml) you use each day.
 */
export function savings(opts: { yourPrice: number; yourQty: number; officialPerUnit: number; perDay?: number | null }): Savings | null {
  const { yourPrice, yourQty, officialPerUnit, perDay } = opts;
  if (!(yourPrice > 0) || !(yourQty > 0) || !(officialPerUnit > 0)) return null;
  const yourPerUnit = yourPrice / yourQty;
  const diff = yourPerUnit - officialPerUnit;
  if (diff <= 0.0001) return { kind: "none", yourPerUnit: round2(yourPerUnit * 1000) / 1000, difference: round2(-diff) };
  const perMonth = perDay && perDay > 0 ? round2(diff * perDay * 30) : null;
  return {
    kind: "saving",
    yourPerUnit,
    perUnit: diff,
    percent: percentLess(diff, yourPerUnit),
    perMonth,
    perYear: perMonth === null ? null : round2(perMonth * 12),
  };
}
