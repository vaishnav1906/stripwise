// Helpers for reading CSVs whose column names vary between datasets.
import { parseCsv } from "../csv";

export type Table = { header: string[]; rows: string[][] };

export function readTable(text: string): Table {
  const all = parseCsv(text).filter((r) => r.some((c) => c.trim() !== ""));
  if (all.length < 2) throw new Error("The CSV has no data rows.");
  return { header: all[0].map((h) => h.trim().toLowerCase()), rows: all.slice(1) };
}

/** The first column whose name matches one of the patterns, in order of preference; -1 when none does. */
export function column(header: string[], ...patterns: RegExp[]): number {
  for (const re of patterns) {
    const i = header.findIndex((h) => re.test(h));
    if (i >= 0) return i;
  }
  return -1;
}

export const cell = (row: string[], i: number): string => (i >= 0 ? (row[i] ?? "").replace(/\s+/g, " ").trim() : "");

export function money(v: string): number {
  const n = Number(v.replace(/[₹,\s]|rs\.?|inr/gi, ""));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
}

export function yes(v: string): boolean {
  return /^(?:true|yes|y|1)$/i.test(v.trim());
}

/** A short stable id from text (FNV-1a), for sources without their own ids. */
export function shortId(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}
