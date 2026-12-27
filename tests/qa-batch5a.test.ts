// QA batch 5A (deep QA of 27 Dec 2026): unusual amounts, wrong numbers, price warnings, thyroxine's label, mg and mcg.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ASK_ABOVE_PER_DAY, mustConfirm, numberProblem, packKind, typedNumber, usablePerDay } from "../src/lib/amount";
import { compareGroup } from "../src/lib/compare";
import { data } from "../src/lib/data";
import { DICTS } from "../src/lib/i18n";
import { perDayOf } from "../src/lib/household";
import { comparableStrength, massInMg, otherMassUnits } from "../src/lib/normalise";
import { findBrands } from "../src/lib/searchIntent";
import type { Product, ProductGroup } from "../src/lib/shardTypes";

const round9 = (n: number) => Math.round(n * 1e9) / 1e9;

describe("D3: an unusually high daily amount is asked about before anything is worked out from it", () => {
  it("asks above ten a day of what is taken one by one, not at ten or below", () => {
    expect(ASK_ABOVE_PER_DAY).toBe(10);
    for (const unit of ["tablet", "capsule", "sachet", "vial", "dose"] as const) {
      expect(mustConfirm(10, unit)).toBe(false);
      expect(mustConfirm(10.5, unit)).toBe(true);
      expect(mustConfirm(100, unit)).toBe(true);
    }
  });
  it("doesn't ask about millilitres or grams, or when no amount is given", () => {
    expect(mustConfirm(15, "ml")).toBe(false);
    expect(mustConfirm(30, "g")).toBe(false);
    for (const none of [undefined, null, NaN]) expect(mustConfirm(none, "tablet")).toBe(false);
  });
  it("a confirmation counts for that amount only", () => {
    expect(mustConfirm(100, "tablet", 100)).toBe(false);
    expect(mustConfirm(101, "tablet", 100)).toBe(true);
    expect(usablePerDay({ perDay: "100" }, "tablet")).toBeUndefined();
    // changed on purpose in batch 6A: a saving is never worked out above 10 a day, confirmed or not (it was 100 here)
    expect(usablePerDay({ perDay: "10" }, "tablet")).toBe(10);
    expect(usablePerDay({ perDay: "10.5" }, "tablet")).toBeUndefined();
    expect(usablePerDay({ perDay: "-2" }, "tablet")).toBeUndefined();
  });
  it("reads a monthly amount as its daily one: 3000 a month is 100 a day", () => {
    expect(perDayOf({ perMonth: 3000 })).toBe(100);
    expect(perDayOf({ perDay: 2 })).toBe(2);
    expect(perDayOf({})).toBeNull();
  });
  it("never says a confirmed amount is safe, in any language", () => {
    expect(DICTS.en["amount.confirmed"]).toMatch(/can't tell whether that is safe/);
    const csv = readFileSync("docs/qa/round2/review-package/language-review-package.csv", "utf8");
    for (const key of ["amount.ask", "amount.askText", "amount.yes", "amount.confirmed", "amount.hidden", "household.toConfirm", "num.positive", "num.whole", "num.kept", "price.unusualRule"]) {
      for (const lang of ["en", "hi", "mr"] as const) expect(DICTS[lang][key], `${lang} ${key}`).toBeTruthy();
      expect(csv, key).toMatch(new RegExp(`,${key.replace(".", "\\.")},.*batch 5A\\): new\\. AWAITING NATIVE-SPEAKER REVIEW`));
    }
  });
});

describe("numbers that can't be right are named, and never used", () => {
  it.each([["-5", "positive"], ["0", "positive"], ["0.5", null], ["", null], ["12", null], ["1e999", "positive"]])("%s -> %s", (text, problem) => {
    expect(numberProblem(text)).toBe(problem);
    if (problem) expect(typedNumber(text)).toBeUndefined();
  });
  it("a pack holds whole tablets, but any number of millilitres", () => {
    expect(numberProblem("1.5", packKind("tablet"))).toBe("whole");
    expect(numberProblem("7.5", packKind("ml"))).toBeNull();
  });
});

describe("D8: a suspicious price carries its warning wherever it is listed", () => {
  const p = (id: string, unitPrice: number, source: Product["source"] = "brand"): Product =>
    ({ id, source, name: id, manufacturer: "M", unitSize: "strip of 10 tablets", unitCount: 10, unitType: "tablet", mrp: unitPrice * 10, unitPrice }) as Product;
  const group = { key: "k", descriptor: "x=1 mg | tablet | immediate", form: "tablet", release: "immediate", nti: false, products: [p("ODD", 0.1), p("ODD2", 0.2), p("A", 4), p("B", 5), p("C", 6), p("JA", 0.3, "pmbi")] } as unknown as ProductGroup;
  const flagged = (ref: string | null) => {
    const c = compareGroup(group, ref);
    const ids = c.tier2.filter((a) => a.unusuallyCheap).map((a) => a.product.id);
    return [...ids, ...(c.refWarning.unusuallyCheap ? [ref] : [])].sort();
  };
  it("the same products are flagged whatever they are compared with, the product itself included", () => {
    for (const ref of [null, "ODD", "ODD2", "A", "C", "JA"]) expect(flagged(ref), String(ref)).toEqual(["ODD", "ODD2"]);
  });
  it("an official price is never flagged as too low", () => {
    expect(compareGroup(group, "JA").refWarning).toEqual({});
  });
  it("the warning isn't drawn from inside the saving line, where a dearer price would lose it", () => {
    const src = readFileSync("src/components/TierView.tsx", "utf8");
    const saving = src.slice(src.indexOf("function Saving("), src.indexOf("function Community("));
    expect(saving).not.toContain("unusuallyCheap");
    expect(src.slice(src.indexOf("function ProductCard("))).toContain('data-testid="unusual-price"');
  });
});

describe("D4: thyroxine is not labelled as the opposite of what it does", () => {
  const groupOf = (re: RegExp) => new Set(data.catalog.filter((m) => m.parsed.components.some((c) => re.test(c.salt))).map((m) => m.group));
  it("thyroxine is a thyroid hormone; carbimazole and methimazole stay anti-thyroid", () => {
    expect(groupOf(/thyroxine/)).toEqual(new Set(["Thyroid hormone"]));
    expect(groupOf(/carbimazole|methimazole/)).toEqual(new Set(["Anti-Thyroid"]));
  });
});

describe("D6: a strength means the same in mg, mcg and g", () => {
  const search = (q: string) => data.search.search(q, 500).map((m) => m.id).sort();
  // a needle's "18G" is its gauge, not 18 grams
  const singles = data.catalog.filter((m) => {
    const [c, ...more] = m.parsed.components;
    return more.length === 0 && c?.strength && !c.strength.per && massInMg(c.strength.value, c.strength.unit) !== null && !/needle|scalp vein|madhu/i.test(m.name);
  });

  it("every single-ingredient official medicine is found by its strength in mg and in mcg, with the same results", () => {
    expect(singles.length).toBeGreaterThan(1000);
    const wrong: string[] = [];
    for (const m of singles) {
      const c = m.parsed.components[0];
      const mg = massInMg(c.strength!.value, c.strength!.unit)!;
      const a = search(`${c.salt} ${mg} mg`);
      const b = search(`${c.salt} ${round9(mg * 1000)} mcg`);
      if (!a.includes(m.id) || a.join() !== b.join()) wrong.push(`${m.id} ${m.name}`);
    }
    expect(wrong).toEqual([]);
  }, 60_000); // over 2,000 searches
  it("search and Check agree on which strengths are equal", () => {
    for (const m of singles) {
      const s = m.parsed.components[0].strength!;
      expect(comparableStrength(s)).toBe(comparableStrength({ value: massInMg(s.value, s.unit)!, unit: "mg" }));
    }
  });
  it("the reported searches work", () => {
    for (const q of ["levothyroxine 0.05mg", "thyroxine 0.05 mg", "levothyroxine 50 µg", "levothyroxine 50 micrograms"]) expect(search(q), q).toEqual(["ja-1221"]);
    expect(search("digoxin 250mcg")).toEqual(search("digoxin 0.25mg"));
    expect(search("folic acid 5000 mcg")).toEqual(search("folic acid 5mg"));
  });
  it("a different strength is still a different strength", () => {
    expect(search("levothyroxine 0.5 mg")).not.toContain("ja-1221");
    expect(search("levothyroxine 0.05 mcg")).not.toContain("ja-1221");
  });
  it("writes a strength in the other units, and leaves other text alone", () => {
    expect(otherMassUnits("thyronorm 0.05mg")).toEqual(["thyronorm 50 mcg"]);
    expect(otherMassUnits("meropenem 1000mg")).toEqual(["meropenem 1000000 mcg", "meropenem 1 g", "meropenem 1 gm"]);
    expect(otherMassUnits("dolo 650")).toEqual([]);
    expect(otherMassUnits("insulin 40 iu")).toEqual([]);
  });
  it("brand names are found in the other unit too, but only when the text as typed finds none", async () => {
    const names = [{ id: "t50", name: "Thyronorm 50mcg Tablet", form: "tablet" }, { id: "t500", name: "Thyronorm 500mcg Tablet", form: "tablet" }];
    const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
    const lookup = async (q: string) => names.filter((n) => plain(n.name).startsWith(plain(q)));
    expect((await findBrands("thyronorm 0.05mg", lookup)).exact.map((h) => h.id)).toEqual(["t50"]);
    expect((await findBrands("thyronorm 50mcg", lookup)).exact.map((h) => h.id)).toEqual(["t50"]);
  });
});

describe("the tablet icon doesn't look like a 'prohibited' sign", () => {
  it("is a tablet seen from the side, not a circle with a line through it", () => {
    const icon = readFileSync("src/components/FormBadge.tsx", "utf8").match(/case "tablet":\s+return <svg[^\n]*/)![0];
    expect(icon).not.toContain("<circle");
    expect(icon).toContain("<ellipse");
  });
});
