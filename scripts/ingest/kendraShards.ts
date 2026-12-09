// Jan Aushadhi Kendra directory as small files the store finder fetches on demand:
//   public/data/kendras/pin-<first 3 PIN digits>.json   for a PIN code typed in
//   public/data/kendras/geo-<lat cell>_<lng cell>.json  for a GPS position (half-degree cells)
import { cellOf, cellFile, pinFile } from "../../src/lib/stores";
import type { Kendra } from "./types";

/** [code, name, address, pincode, phone, lat, lng, operator] */
export type KendraRow = [string, string, string, string, string, number | null, number | null, string];

export function buildKendraShards(kendras: Kendra[]): Map<string, string> {
  const files = new Map<string, KendraRow[]>();
  const add = (file: string, row: KendraRow) => files.set(file, [...(files.get(file) ?? []), row]);
  for (const k of [...kendras].sort((a, b) => a.pincode.localeCompare(b.pincode) || a.code.localeCompare(b.code))) {
    // the district helps people recognise the area, so it goes on the address line (once)
    const address = k.district && !k.address.toLowerCase().includes(k.district.toLowerCase()) ? `${k.address}, ${k.district}` : k.address;
    const row: KendraRow = [k.code, k.name, address, k.pincode, k.phone ?? "", k.lat ?? null, k.lng ?? null, k.operator ?? ""];
    add(pinFile(k.pincode), row);
    if (k.lat !== undefined && k.lng !== undefined) add(cellFile(cellOf({ lat: k.lat, lng: k.lng })), row);
  }
  return new Map([...files.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([f, rows]) => [f, JSON.stringify({ v: 1, k: rows })]));
}
