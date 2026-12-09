// Phase 3: the pharmacist card's content and fit, and the household savings maths.
import { describe, expect, it } from "vitest";
import { CAUTION_TEXT } from "../src/lib/compare";
import { householdLine, householdSummary, unitsPerMonth, type PricePoint } from "../src/lib/household";
import { buildCard, buildListCard, CONTENT_BOTTOM, drawCard, ingredientsFromDescriptor, measureCard, NOTE_EN, NOTE_HI, readableStrength } from "../src/lib/pharmacistCard";
import type { Product, ProductGroup } from "../src/lib/shardTypes";

const product = (over: Partial<Product>): Product => ({
  id: "x", source: "brand", name: "X", manufacturer: "", unitSize: "strip of 15 tablets", unitCount: 15, unitType: "tablet", mrp: 30, unitPrice: 2, ...over,
});
const group = (over: Partial<ProductGroup> = {}): ProductGroup => ({
  key: "k", descriptor: "paracetamol=650 mg | tablet | immediate", form: "tablet", release: "immediate", nti: false, products: [], ...over,
});
const dolo = product({ id: "dolo", name: "Dolo 650 Tablet", manufacturer: "Micro Labs Ltd", mrp: 34.27, unitPrice: 2.2847 });
const ja = product({ id: "ja-511", source: "pmbi", name: "Paracetamol Tablets IP 650 mg", unitSize: "15's", mrp: 15.47, unitPrice: 1.0313, drugCode: 511 });

/** A pretend canvas: measures text as ~0.55 of the font size per character, and records what was painted. */
function fakeCtx() {
  const painted: string[] = [];
  const ctx = {
    fillStyle: "", strokeStyle: "", lineWidth: 1, textBaseline: "top", font: "400 30px x",
    fillRect() {},
    strokeRect() {},
    fillText(t: string) {
      painted.push(t);
    },
    measureText(t: string) {
      const size = Number(/(\d+)px/.exec(ctx.font)?.[1] ?? 30);
      return { width: t.length * size * 0.55 } as TextMetrics;
    },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, painted };
}

describe("pharmacist card content", () => {
  it("names the prescribed brand, the exact composition, the chosen equivalent with its drug code, and both notes", () => {
    const card = buildCard({ group: group(), prescribed: dolo, equivalent: ja, brandAsOf: "(as of Nov 2022)", pmbiAsOf: "(9 December 2026)" });
    expect(card.title).toBe("StripWise — Medicine Composition Reference");
    expect(card.prescribed?.[0].value).toBe("Dolo 650 Tablet (Micro Labs Ltd)");
    expect(card.prescribed?.[1].value).toBe("₹34.27 for strip of 15 tablets (₹2.28 per tablet), listed MRP (as of Nov 2022)");
    expect(card.composition).toEqual([
      { label: "Active ingredients", value: "Paracetamol 650 mg" },
      { label: "Form and release", value: "tablet, ordinary (immediate release)" },
    ]);
    expect(card.equivalent?.[0]).toEqual({ label: "Jan Aushadhi equivalent", value: "Paracetamol Tablets IP 650 mg (drug code 511)" });
    expect(card.equivalent?.[1].value).toContain("PMBI official list (9 December 2026)");
    expect(card.noteEn).toBe(NOTE_EN);
    expect(card.noteHi).toBe(NOTE_HI);
    expect(card.warning).toBeNull();
    expect(card.footer).toMatch(/Information only, not medical advice/);
  });
  it("carries the caution for NTI and modified-release medicines", () => {
    expect(buildCard({ group: group({ nti: true }), prescribed: dolo, equivalent: ja, brandAsOf: "", pmbiAsOf: "" }).warning).toContain(CAUTION_TEXT);
    const sr = buildCard({ group: group({ release: "sustained" }), prescribed: null, equivalent: null, brandAsOf: "", pmbiAsOf: "" });
    expect(sr.warning).toContain("Modified-release");
    expect(sr.composition[1].value).toContain("sustained");
    expect(sr.prescribed).toBeNull();
  });
  it("shows strengths as printed: micrograms under 1 mg", () => {
    expect(readableStrength("0.05 mg")).toBe("50 mcg");
    expect(readableStrength("0.5 mg/ml")).toBe("500 mcg/ml");
    expect(readableStrength("650 mg")).toBe("650 mg");
    expect(ingredientsFromDescriptor("levothyroxine=0.05 mg | tablet | immediate")).toEqual(["Levothyroxine 50 mcg"]);
    expect(ingredientsFromDescriptor("amoxicillin=500 mg; potassium clavulanate=125 mg | tablet | immediate")).toEqual(["Amoxicillin 500 mg", "Potassium Clavulanate 125 mg"]);
  });
  it("always fits above the footer, shrinking long cards and still painting every part", () => {
    const long = buildCard({
      group: group({ nti: true, descriptor: "amoxicillin=500 mg; potassium clavulanate=125 mg; lactobacillus=60 mg | tablet | sustained", release: "sustained" }),
      prescribed: product({ name: "A Very Long Brand Name Duo Forte Plus 625 Tablet SR", manufacturer: "An Exceptionally Long Pharmaceutical Manufacturer Private Limited" }),
      equivalent: product({ name: "Another Extremely Long Equivalent Brand Name 625 Tablet", manufacturer: "Some Other Long Maker Pvt Ltd" }),
      brandAsOf: "(as of Nov 2022)",
      pmbiAsOf: "",
    });
    const { ctx, painted } = fakeCtx();
    const scale = drawCard(ctx, long);
    expect(measureCard(ctx, long, scale)).toBeLessThanOrEqual(CONTENT_BOTTOM);
    const text = painted.join(" ");
    expect(text).toContain("NOTE FOR THE PHARMACIST");
    expect(text).toContain("Information only, not medical advice");
    expect(text).toMatch(/Consult your doctor/);
    const short = buildCard({ group: group(), prescribed: dolo, equivalent: ja, brandAsOf: "", pmbiAsOf: "" });
    expect(drawCard(fakeCtx().ctx, short)).toBe(1); // a normal card isn't shrunk
  });
  it("makes one card for a whole list, with a caution when any medicine needs care", () => {
    const card = buildListCard([
      { name: "Dolo 650 Tablet", descriptor: "paracetamol=650 mg | tablet | immediate", choice: "Ask for: Paracetamol Tablets IP 650 mg", careful: false },
      { name: "Thyronorm 50mcg", descriptor: "levothyroxine=0.05 mg | tablet | immediate", choice: "Keep current brand", careful: true },
    ]);
    expect(card.list?.map((i) => i.composition)).toEqual(["Paracetamol 650 mg (tablet)", "Levothyroxine 50 mcg (tablet)"]);
    expect(card.warning).toContain(CAUTION_TEXT);
  });
});

describe("household savings", () => {
  const p = (unitPrice: number, unitType: PricePoint["unitType"] = "tablet"): PricePoint => ({ name: "x", unitPrice, unitType });
  it("works out a month from a daily amount, or takes a custom monthly amount", () => {
    expect(unitsPerMonth(2)).toBe(60);
    expect(unitsPerMonth(2, 45)).toBe(45);
    expect(unitsPerMonth(undefined, undefined)).toBeNull();
    expect(unitsPerMonth(0)).toBeNull();
  });
  it("compares today's cost with the chosen option, and the best possible", () => {
    const line = householdLine({ current: p(2.28), brand: p(0.33), generic: p(1.03), unitsPerMonth: 90, choice: "generic" });
    expect(line).toEqual({ currentMonthly: 205.2, chosenMonthly: 92.7, monthlySaving: 112.5, potentialMonthlySaving: 175.5, unitMismatch: false });
    expect(householdLine({ current: p(2.28), brand: p(0.33), generic: null, unitsPerMonth: 90, choice: "current" }).monthlySaving).toBe(0);
  });
  it("never compares across units", () => {
    const line = householdLine({ current: p(2, "g"), brand: p(1, "ml"), generic: null, unitsPerMonth: 30, choice: "brand" });
    expect(line).toMatchObject({ unitMismatch: true, monthlySaving: null, potentialMonthlySaving: null });
  });
  it("suggests no saving for a medicine that needs care, but still shows its cost", () => {
    const line = householdLine({ current: p(0.56), brand: null, generic: p(0.3), unitsPerMonth: 30, choice: "current", careful: true });
    expect(line).toMatchObject({ currentMonthly: 16.8, potentialMonthlySaving: null });
  });
  it("adds up the household, leaving out what can't be counted", () => {
    const lines = [
      householdLine({ current: p(2.28), brand: p(0.33), generic: p(1.03), unitsPerMonth: 90, choice: "generic" }),
      householdLine({ current: p(0.56), brand: null, generic: p(0.3), unitsPerMonth: 30, choice: "current", careful: true }),
      householdLine({ current: p(1), brand: null, generic: null, unitsPerMonth: null, choice: "current" }),
      householdLine({ current: p(2, "g"), brand: p(1, "ml"), generic: null, unitsPerMonth: 30, choice: "brand" }),
    ];
    expect(householdSummary(lines)).toEqual({
      counted: 2, skipped: 2, currentMonthly: 222, chosenMonthly: 109.5, monthlySaving: 112.5, yearlySaving: 1350,
      potentialMonthlySaving: 175.5, potentialYearlySaving: 2106,
    });
  });
});
