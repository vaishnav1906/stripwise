import { describe, expect, it } from "vitest";
import { parsePackSize } from "../src/lib/pack";
import { data } from "../src/lib/data";

const q = (s: string, form: Parameters<typeof parsePackSize>[1] = "tablet") => parsePackSize(s, form);

describe("pack sizes", () => {
  it("reads the common strip formats", () => {
    expect(q("10's").qty).toBe(10);
    expect(q("15's").qty).toBe(15);
    expect(q("10 Tab").qty).toBe(10);
    expect(q("10 Caps", "capsule")).toMatchObject({ qty: 10, unit: "capsule" });
    expect(q("Strip of 10 tablets").qty).toBe(10);
    expect(q("10 s in Bottle").qty).toBe(10);
  });
  it("multiplies grids into single units and keeps the strip count", () => {
    expect(q("1x15")).toMatchObject({ qty: 15, strips: 1 });
    expect(q("1 x 10")).toMatchObject({ qty: 10, strips: 1 });
    expect(q("10x10")).toMatchObject({ qty: 100, strips: 10 });
  });
  it("reads liquids, creams and ampoules", () => {
    expect(q("60 ml bottle", "syrup")).toMatchObject({ qty: 60, unit: "ml" });
    expect(q("100ml", "syrup")).toMatchObject({ qty: 100, unit: "ml" });
    expect(q("10gm Tube", "cream")).toMatchObject({ qty: 10, unit: "g" });
    expect(q("1kg Jar", "powder")).toMatchObject({ qty: 1000, unit: "g" });
    expect(q("bottle of 2 Ltr Solution", "solution")).toMatchObject({ qty: 2000, unit: "ml" });
    expect(q("5x2ml Ampoule", "injection")).toMatchObject({ qty: 5, unit: "vial" });
    expect(q("1x1 PFS", "injection")).toMatchObject({ qty: 1, unit: "vial" });
    expect(q("1 Vial", "injection")).toMatchObject({ qty: 1, unit: "vial" });
  });
  it("reads the unusual official PMBI wording", () => {
    expect(q("Vial & Wfi", "injection")).toMatchObject({ qty: 1, unit: "vial" });
    expect(q("Vial with WFI and Transfer canula in Mono Carton", "injection").qty).toBe(1);
    expect(q("4mg/vial", "injection").qty).toBe(1);
    expect(q("One in Mono-Pack")).toMatchObject({ qty: 1, unit: "unit" });
    expect(q("Three in Mono-Pack").qty).toBe(3);
    expect(q("Pair in Mono-Pack")).toMatchObject({ qty: 2, unit: "unit" });
    expect(q("Pack of 10 Sanitary Napkins")).toMatchObject({ qty: 10, unit: "unit" });
    expect(q("Combikit of 20 Tablets in Mono Carton")).toMatchObject({ qty: 20, unit: "tablet" });
    expect(q("1 Strip in Foil Wrap Pack Size: 25's").qty).toBe(25);
  });
  it("refuses to guess an ambiguous pack", () => {
    for (const s of ["KIT", "Four Strips in Mono-Pack", "Five in Mono-Pack X 100", "25 Strips", ""]) {
      expect(q(s)).toMatchObject({ qty: null, basis: "unreadable" });
    }
  });
  it("resolves nearly all of the real official list", () => {
    const unreadable = data.catalog.filter((m) => m.packQty === null);
    expect(unreadable.length).toBeLessThanOrEqual(12); // was 143 before the new parser; the rest are devices, kits, injections with no stated volume and sprays with no dose count
  });
});

import { unitBasis } from "../src/lib/pack";
import { parseMedicine } from "../src/lib/normalise";
describe("catalogue pack labels and comparable units", () => {
  const basis = (name: string, pack: string) => {
    const p = parseMedicine(name);
    return unitBasis(p, parsePackSize(pack, p.form));
  };
  it("reads '<container> of N <item>' labels", () => {
    expect(q("strip of 10 soft gelatin capsules", "capsule")).toMatchObject({ qty: 10, unit: "capsule" });
    expect(q("bottle of 100 ml Syrup", "syrup")).toMatchObject({ qty: 100, unit: "ml" });
    expect(q("tube of 15 gm Cream", "cream")).toMatchObject({ qty: 15, unit: "g" });
    expect(q("packet of 59 suppositories", "suppository")).toMatchObject({ qty: 59, unit: "unit" });
  });
  it("compares injections dosed per vial per vial, and concentrations per ml", () => {
    expect(basis("Ceftriaxone Injection 1000mg", "vial of 1 Injection")).toEqual({ qty: 1, unit: "vial" });
    expect(basis("Ceftriaxone Injection 1000mg", "box of 5 injection")).toEqual({ qty: 5, unit: "vial" });
    expect(basis("Amikacin Injection 500mg", "vial of 2 ml Injection")).toEqual({ qty: 1, unit: "vial" });
    expect(basis("Ondansetron Injection 2mg/ml", "vial of 2 ml Injection")).toEqual({ qty: 2, unit: "ml" });
    expect(basis("Ondansetron Injection 2mg/ml", "vial of 1 Injection")).toEqual({ qty: null, unit: "ml" }); // volume unknown
    expect(basis("Ondansetron Injection 2mg/ml", "5x2ml Ampoule")).toEqual({ qty: 10, unit: "ml" });
  });
  it("counts inhalers in doses, and refuses an inhaler without a dose count", () => {
    expect(basis("Salbutamol Inhaler 100mcg", "200 MD")).toEqual({ qty: 200, unit: "dose" });
    expect(basis("Salbutamol Rotacaps 200mcg", "30's")).toEqual({ qty: 30, unit: "dose" });
    expect(basis("Budesonide Respules 0.5mg/2ml", "2 ML")).toEqual({ qty: 1, unit: "dose" });
    expect(basis("Salbutamol Inhaler 100mcg", "packet of 1 mdi inhaler")).toEqual({ qty: null, unit: "unit" });
  });
});
