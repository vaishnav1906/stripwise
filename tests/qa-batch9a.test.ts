// Batch 9A: "dol" shows Dolo after two Dol products; the English left on Hindi and Marathi pages.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DICTS } from "../src/lib/i18n";
import { formName, groupName, packText, perUnitLabel } from "../src/lib/localText";
import { findBrands, nextLetterName, startsOrder, suggestOrder } from "../src/lib/searchIntent";
import { createShardReader } from "../src/lib/shards";
import { monthLabel } from "../src/lib/sources";

describe("a name one letter longer than the word typed", () => {
  const reader = createShardReader(async (p) => JSON.parse(readFileSync(`public${p}`, "utf8")));
  const word = (n: string) => n.toLowerCase().split(/[^a-z0-9]/)[0];
  it("'dol': two Dol products, then Dolo", async () => {
    const f = await findBrands("dol", reader.searchNames, 5000);
    const names = suggestOrder(f.exact, f.rest).map((h) => word(h.name));
    expect(names.slice(0, 4)).toEqual(["dol", "dol", "dolo", "dolo"]);
    expect(word(startsOrder(f.rest, 40, "dol")[0].name)).toBe("dolo");
  });
  it.each(["pan", "dolo", "calpol"])("a complete name isn't interrupted: %s", async (q) => {
    const f = await findBrands(q, reader.searchNames, 5000);
    expect(nextLetterName(q, f.rest)).toBeNull();
  });
});

describe("packs, forms and prices in the reader's language", () => {
  it.each([
    ["strip of 15 tablets", "15 गोलियों की स्ट्रिप", "15 गोळ्यांची स्ट्रिप"],
    ["strip of 1 Tablet", "1 गोली की स्ट्रिप", "1 गोळीची स्ट्रिप"],
    ["strip of 10 tablet sr", "10 गोलियों की स्ट्रिप (SR)", "10 गोळ्यांची स्ट्रिप (SR)"],
    ["tube of 15 gm Cream", "15 ग्राम क्रीम की ट्यूब", "15 ग्रॅम क्रीमची ट्यूब"],
    ["bottle of 60 ml Oral Suspension", "60 मिलीलीटर Oral Suspension की बोतल", "60 मिलीलिटर Oral Suspensionची बाटली"],
    ["strip of 10 soft gelatin capsules", "10 soft gelatin capsules की स्ट्रिप", "10 soft gelatin capsulesची स्ट्रिप"],
    ["10's", "10 नग", "10 नग"],
    ["Vial & Wfi", "Vial & Wfi", "Vial & Wfi"],
  ])("%s", (en, hi, mr) => expect([packText("en", en), packText("hi", en), packText("mr", en)]).toEqual([en, hi, mr]));

  it("no number or release label is lost from any pack in the data", () => {
    const packs = new Set<string>();
    const manifest = JSON.parse(readFileSync("src/data/medicines.json", "utf8")) as { rows: unknown[][] };
    for (const r of manifest.rows) packs.add(String(r[2]));
    for (const s of ["vd", "00", "a1", "3f"]) {
      const g = JSON.parse(readFileSync(`public/data/shards/${s}.json`, "utf8")).g as Record<string, [string, string, string, unknown, unknown[][]]>;
      for (const v of Object.values(g)) for (const i of v[4]) packs.add(String(i[4]));
    }
    expect(packs.size).toBeGreaterThan(200);
    for (const p of packs) for (const lang of ["hi", "mr"] as const) {
      const out = packText(lang, p);
      expect(out.match(/\d+(\.\d+)?/g), p).toEqual(p.match(/\d+(\.\d+)?/g));
      const label = p.match(/^strip of \d+ (?:tablet|capsule)s? ([a-z]{2,3})$/i)?.[1];
      if (label) expect(out, p).toContain(`(${label.toUpperCase()})`);
    }
  });

  it("form, treatment type, unit price and month; English as before", () => {
    expect([formName("en", "tablet"), formName("hi", "tablet"), formName("mr", "nothing-known")]).toEqual(["tablet", "टैबलेट", "nothing-known"]);
    expect([groupName("en", "Antibiotics"), groupName("mr", "Antibiotics"), groupName("hi", "Smoking Cessation")]).toEqual(["Antibiotics", "अँटिबायोटिक", "Smoking Cessation"]);
    expect([perUnitLabel("en", 2.53, "tablet"), perUnitLabel("hi", 2.53, "tablet"), perUnitLabel("hi", null, "tablet")]).toEqual(["₹2.53 per tablet", "₹2.53 प्रति गोली", "—"]);
    expect(monthLabel("2022-11")).toBe("Nov 2022");
    for (const lang of ["hi", "mr"] as const) expect(monthLabel("2022-11", lang)).toMatch(/^[\u0900-\u097f]+ 2022$/);
  });

  it("every new text is in the review sheet", () => {
    const sheet = readFileSync("docs/qa/round2/review-package/language-review-package.csv", "utf8");
    const keys = Object.keys(DICTS.en).filter((k) => /^(form|group|pack)\.|^source\.(pmbi|checked)$|^price\.processing$|^card\.askFirst$|^search\.moreNamed$/.test(k));
    expect(keys.length).toBe(61);
    for (const k of keys) expect(sheet, k).toMatch(new RegExp(`,${k.replace(/\./g, "\\.")},.*batch 9A\\): new\\. AWAITING`));
  });
});
