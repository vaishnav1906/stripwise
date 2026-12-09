import { describe, expect, it } from "vitest";
import { DICTS, REVIEW_NEEDED, translate, type Lang } from "../src/lib/i18n";

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("translations", () => {
  const en = Object.keys(DICTS.en).sort();

  it.each(["hi", "mr"] as Lang[])("%s has exactly the same keys as English", (lang) => {
    expect(Object.keys(DICTS[lang]).sort()).toEqual(en);
  });

  it.each(["hi", "mr"] as Lang[])("%s keeps every {placeholder} of the English text", (lang) => {
    for (const key of en) expect(placeholders(DICTS[lang][key]), `${lang} ${key}`).toEqual(placeholders(DICTS.en[key]));
  });

  it.each(["hi", "mr"] as Lang[])("%s has no empty or untranslated strings", (lang) => {
    for (const key of en) {
      expect(DICTS[lang][key].trim(), `${lang} ${key}`).not.toBe("");
      // a sentence left in English is a missed translation (short labels with names like MRP are allowed)
      if (DICTS.en[key].split(" ").length > 4) expect(DICTS[lang][key], `${lang} ${key}`).not.toBe(DICTS.en[key]);
      expect(DICTS[lang][key], `${lang} ${key}`).toMatch(/[ऀ-ॿ]/); // Devanagari script
    }
  });

  it("flags every clinical caution for native pharmacist review", () => {
    for (const lang of ["hi", "mr"] as const) {
      for (const k of REVIEW_NEEDED[lang]) expect(en, `${lang} review key ${k}`).toContain(k);
      for (const k of ["caution.text", "caution.nti", "caution.release", "caution.short", "footer.disclaimer", "speech.info"]) {
        expect(REVIEW_NEEDED[lang]).toContain(k);
      }
    }
  });

  it("fills placeholders and falls back to English, then to the key", () => {
    expect(translate("hi", "tiers.drugCode", { code: 511 })).toBe("ड्रग कोड 511");
    expect(translate("mr", "tiers.checkStore", { store: "PharmEasy" })).toBe("PharmEasy वर आजची किंमत पहा");
    expect(translate("en", "saving.save", { amount: "₹1.95", unit: "tablet", percent: 85, name: "Dolo 650 Tablet" })).toBe("₹1.95 less per tablet (85%) than Dolo 650 Tablet, at listed MRPs");
    expect(translate("hi", "no.such.key")).toBe("no.such.key");
  });

  it("keeps brand and medicine names in English inside translated text", () => {
    expect(translate("hi", "search.placeholder")).toContain("Dolo 650");
    expect(translate("mr", "search.placeholder")).toContain("paracetamol");
  });
});
