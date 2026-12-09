// Optional reference data: NPPA/DPCO ceiling prices and the Jan Aushadhi Kendra directory.
import { canonicalKey } from "../../src/lib/canonical";
import { findForm, parseMedicine } from "../../src/lib/normalise";
import { cell, column, money, readTable } from "./columns";
import type { CeilingPrice, Kendra } from "./types";

/**
 * Ceiling prices: columns like composition (salt + strength), dosage_form, ceiling_price, unit, notified_on.
 * A row whose composition can't be keyed exactly is dropped and counted: a ceiling shown on the wrong medicine
 * would be worse than none.
 */
export function ceilingsFromCsv(text: string, sourceName: string): { ceilings: CeilingPrice[]; dropped: number } {
  const { header, rows } = readTable(text);
  const iComp = column(header, /composition|formulation|medicine|salt/);
  const iForm = column(header, /dosage[_\s]*form|^form$/);
  const iPrice = column(header, /ceiling/, /price/);
  const iUnit = column(header, /^unit$/, /unit/);
  const iDate = column(header, /notif|date|s\.?o\.?/);
  if (iComp < 0 || iPrice < 0) throw new Error(`Couldn't find the composition and ceiling price columns. Found: ${header.join(" | ")}`);
  const ceilings: CeilingPrice[] = [];
  let dropped = 0;
  for (const r of rows) {
    const composition = [cell(r, iComp), cell(r, iForm)].filter(Boolean).join(" ");
    const parsed = parseMedicine(composition, findForm(composition)?.form);
    const key = canonicalKey(parsed);
    const price = money(cell(r, iPrice));
    if (!key || price <= 0) {
      dropped += 1;
      continue;
    }
    const unitText = cell(r, iUnit).toLowerCase();
    ceilings.push({
      canonicalKey: key,
      composition,
      ceilingPerUnit: price,
      unitType: /ml/.test(unitText) ? "ml" : /\bg\b|gram/.test(unitText) ? "g" : /cap/.test(unitText) ? "capsule" : /vial|amp/.test(unitText) ? "vial" : "tablet",
      notifiedOn: cell(r, iDate),
      sourceName,
    });
  }
  return { ceilings, dropped };
}

/** Kendra directory: code, name, address, district, state, pincode, lat, lng. Rows without a 6-digit PIN are dropped. */
export function kendrasFromCsv(text: string): { kendras: Kendra[]; dropped: number } {
  const { header, rows } = readTable(text);
  const i = {
    code: column(header, /kendra[_\s]*code|store[_\s]*code|^code$/),
    name: column(header, /kendra[_\s]*name|store[_\s]*name|^name$/),
    address: column(header, /address/),
    district: column(header, /district/),
    state: column(header, /state/),
    pin: column(header, /pin/),
    phone: column(header, /phone|mobile|contact/),
    operator: column(header, /operator|owner|proprietor/),
    lat: column(header, /^lat/),
    lng: column(header, /^lng|^lon/),
  };
  const kendras: Kendra[] = [];
  let dropped = 0;
  for (const r of rows) {
    const pincode = cell(r, i.pin).replace(/\s/g, "");
    if (!/^[1-9]\d{5}$/.test(pincode) || !cell(r, i.address)) {
      dropped += 1;
      continue;
    }
    const lat = Number(cell(r, i.lat));
    const lng = Number(cell(r, i.lng));
    const inIndia = Number.isFinite(lat) && Number.isFinite(lng) && lat > 6 && lat < 38 && lng > 68 && lng < 98;
    kendras.push({
      code: cell(r, i.code),
      name: cell(r, i.name) || "Jan Aushadhi Kendra",
      address: cell(r, i.address),
      district: cell(r, i.district) || undefined,
      state: cell(r, i.state),
      pincode,
      ...(cell(r, i.operator) ? { operator: cell(r, i.operator) } : {}),
      ...(/\d{8,}/.test(cell(r, i.phone).replace(/\D/g, "")) ? { phone: cell(r, i.phone) } : {}),
      ...(inIndia ? { lat, lng } : {}),
    });
  }
  return { kendras, dropped };
}
