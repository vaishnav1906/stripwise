// Jan Aushadhi Kendra directory as small files the store finder fetches on demand:
//   public/data/kendras/pin-<first 3 PIN digits>.json   for a PIN code typed in
//   public/data/kendras/geo-<lat cell>_<lng cell>.json  for a GPS position (half-degree cells)
import { cellOf, cellFile, pinFile } from "../../src/lib/stores";
import type { Kendra } from "./types";

/** [code, name, address, pincode, phone, lat, lng]. The operator's name is not published (QA round 3, H4). */
export type KendraRow = [string, string, string, string, string, number | null, number | null];

/** Tidy the directory's free text: stray or unbalanced quotes, "Cama& Albless", doubled spaces and commas */
export function tidyText(s: string): string {
  let t = s.replace(/\\"/g, '"').replace(/\s+/g, " ").trim();
  if ((t.match(/"/g) ?? []).length % 2 === 1) t = t.replace(/"/g, "");
  t = t.replace(/^"(.*)"$/, "$1");
  t = t.replace(/\s*&\s*/g, " & ").replace(/\s*,\s*/g, ", ").replace(/(, )+/g, ", ").replace(/^[,\s]+|[,\s]+$/g, "");
  return t;
}

export function buildKendraShards(kendras: Kendra[]): Map<string, string> {
  const files = new Map<string, KendraRow[]>();
  const add = (file: string, row: KendraRow) => files.set(file, [...(files.get(file) ?? []), row]);
  for (const k of [...kendras].sort((a, b) => a.pincode.localeCompare(b.pincode) || a.code.localeCompare(b.code))) {
    // the district helps people recognise the area, so it goes on the address line (once)
    const base = tidyText(k.address);
    const address = k.district && !base.toLowerCase().includes(k.district.toLowerCase()) ? `${base}, ${tidyText(k.district)}` : base;
    const row: KendraRow = [k.code, tidyText(k.name), address, k.pincode, k.phone ?? "", k.lat ?? null, k.lng ?? null];
    add(pinFile(k.pincode), row);
    if (k.lat !== undefined && k.lng !== undefined) add(cellFile(cellOf({ lat: k.lat, lng: k.lng })), row);
  }
  return new Map([...files.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([f, rows]) => [f, JSON.stringify({ v: 1, k: rows })]));
}
