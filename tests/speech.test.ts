import { describe, expect, it } from "vitest";
import { compareGroup } from "../src/lib/compare";
import { householdSummary, householdLine } from "../src/lib/household";
import { comparisonSpeech, findVoice, householdSpeech, planVoice, spokenRupees } from "../src/lib/speech";
import type { Product, ProductGroup } from "../src/lib/shardTypes";

const P = (id: string, over: Partial<Product>): Product => ({
  id, source: "brand", name: id, manufacturer: "", unitSize: "strip of 15 tablets", unitCount: 15, unitType: "tablet", mrp: 30, unitPrice: 2, ...over,
});
const G = (products: Product[], over: Partial<ProductGroup> = {}): ProductGroup => ({
  key: "k", descriptor: "paracetamol=650 mg | tablet | immediate", form: "tablet", release: "immediate", nti: false, products, ...over,
});
const dolo = P("dolo", { name: "Dolo 650 Tablet", mrp: 34.27, unitPrice: 2.2847 });
const ja = P("ja-511", { source: "pmbi", name: "Paracetamol Tablets IP 650 mg", unitSize: "15's", mrp: 15.47, unitPrice: 1.0313, drugCode: 511 });

describe("spoken comparison", () => {
  it("says the price, the cheaper exact equivalent and the saving, then 'information only'", () => {
    const text = comparisonSpeech("en", compareGroup(G([dolo, ja]), "dolo"), 3);
    expect(text).toContain("Dolo 650 Tablet costs about 34 rupees for strip of 15 tablets, which is 2.28 rupees per tablet.");
    expect(text).toContain("Paracetamol Tablets IP 650 mg has exactly the same composition and costs 1.03 rupees per tablet");
    expect(text).toContain("saves about 1.25 rupees per tablet");
    expect(text).toContain("about 113 rupees a month");
    expect(text).toMatch(/information only, not medical advice/);
  });
  it("speaks the doctor caution and NO saving for NTI and modified-release medicines", () => {
    for (const over of [{ nti: true }, { release: "sustained" as const }]) {
      const text = comparisonSpeech("en", compareGroup(G([dolo, ja], over), "dolo"));
      expect(text).toContain("Consult your doctor before switching brands for this medication.");
      expect(text).not.toMatch(/saves|saving/i);
      expect(text).not.toContain("1.03");
    }
    expect(comparisonSpeech("en", compareGroup(G([dolo, ja], { nti: true }), "dolo"))).toContain("Small differences between brands");
  });
  it("never speaks a saving for an option priced in a different unit", () => {
    const tube = P("tube-g", { name: "Cream G", unitType: "g", unitCount: 30, unitSize: "tube of 30 gm", mrp: 60, unitPrice: 2 });
    const ml = P("tube-ml", { name: "Cream ML", unitType: "ml", unitCount: 30, unitSize: "tube of 30 ml", mrp: 15, unitPrice: 0.5 });
    const text = comparisonSpeech("en", compareGroup(G([tube, ml], { form: "cream" }), "tube-g"));
    expect(text).not.toContain("Cream ML");
    expect(text).toContain("No cheaper product with exactly the same composition was found.");
  });
  it("speaks Hindi and Marathi with the medicine names kept in English", () => {
    const hi = comparisonSpeech("hi", compareGroup(G([dolo, ja]), "dolo"));
    expect(hi).toContain("Dolo 650 Tablet");
    expect(hi).toContain("रुपये");
    expect(hi).toContain("गोली");
    const mr = comparisonSpeech("mr", compareGroup(G([dolo, ja], { nti: true }), "dolo"));
    expect(mr).toContain("डॉक्टरांचा सल्ला घ्या");
    expect(mr).not.toContain("वाचतात");
  });
  it("rounds rupees for speech", () => {
    expect(spokenRupees(34.27)).toBe("34");
    expect(spokenRupees(2.2847)).toBe("2.28");
  });
});

describe("spoken household summary", () => {
  it("says the monthly cost and saving, or asks for the amounts", () => {
    const p = (unitPrice: number) => ({ name: "x", unitPrice, unitType: "tablet" as const });
    const s = householdSummary([householdLine({ current: p(2.28), brand: null, generic: p(1.03), unitsPerMonth: 90, choice: "generic" })]);
    expect(householdSpeech("en", s)).toContain("about 205 rupees a month");
    expect(householdSpeech("en", s)).toContain("a saving of 113 rupees a month, or 1350 rupees a year");
    expect(householdSpeech("en", householdSummary([]))).toContain("Choose how often");
  });
});

describe("voices", () => {
  const v = (lang: string, name = lang) => ({ lang, name, localService: true });
  it("prefers the exact regional voice, then the same language", () => {
    expect(findVoice([v("en-US"), v("hi-IN")], "hi-IN")?.lang).toBe("hi-IN");
    expect(findVoice([v("en_GB")], "en-IN")?.lang).toBe("en_GB");
    expect(findVoice([v("en-US")], "mr-IN")).toBeNull();
  });
  it("falls back gracefully when the device lacks a Hindi or Marathi voice", () => {
    expect(planVoice([v("hi-IN"), v("en-IN")], "hi")).toMatchObject({ textLang: "hi", tag: "hi-IN", note: "none" });
    expect(planVoice([v("hi-IN"), v("en-IN")], "mr")).toMatchObject({ textLang: "mr", tag: "hi-IN", note: "hindi-voice" });
    expect(planVoice([v("en-IN")], "mr")).toMatchObject({ textLang: "en", tag: "en-IN", note: "english-fallback" });
    expect(planVoice([], "hi")).toMatchObject({ textLang: "en", voice: null, note: "english-fallback" });
    expect(planVoice([v("en-US")], "en")).toMatchObject({ textLang: "en", note: "none" });
  });
});
