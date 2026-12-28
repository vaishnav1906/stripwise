// Batch 7A: unusually high prices, never "100% less", names in Hindi letters, stores by PIN, paise on per-unit prices.
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "../src/locales/en.json";
import hi from "../src/locales/hi.json";
import mr from "../src/locales/mr.json";
import { compareGroup, UNUSUALLY_HIGH } from "../src/lib/compare";
import { percentLess, rupeesPerUnit, savings } from "../src/lib/money";
import { cannotSearch, otherScript } from "../src/lib/searchIntent";
import { createShardReader } from "../src/lib/shards";
import type { Product, ProductGroup, ShardFile } from "../src/lib/shardTypes";
import { comparisonSpeech } from "../src/lib/speech";

const json = <T,>(p: string) => JSON.parse(readFileSync(p, "utf8")) as T;
const reader = createShardReader(async (path) => json(`public${path}`));
const p = (id: string, unitPrice: number, source: Product["source"] = "brand"): Product =>
  ({ id, source, name: id, manufacturer: "M", unitSize: "strip of 10 tablets", unitCount: 10, unitType: "tablet", mrp: unitPrice * 10, unitPrice }) as Product;
const group = (products: Product[], over: Partial<ProductGroup> = {}) =>
  ({ key: "k", descriptor: "x=1 mg | tablet | immediate", form: "tablet", release: "immediate", nti: false, products, ...over }) as unknown as ProductGroup;
const g = group([p("HIGH", 57.5), p("A", 1), p("B", 1.1), p("C", 1.2), p("JA", 0.5, "pmbi")]);

describe("a listed price far above the other brands'", () => {
  it("is flagged above 10 times the middle price, on its own page and wherever it is listed", () => {
    expect(UNUSUALLY_HIGH).toBe(10);
    expect(compareGroup(g, "HIGH").refWarning).toEqual({ unusuallyHigh: true });
    for (const ref of [null, "A", "JA"]) expect(compareGroup(g, ref).tier2.filter((a) => a.unusuallyHigh).map((a) => a.product.id)).toEqual(["HIGH"]);
    // exactly 10 times is not "more than 10 times"; two brands are too few to know a middle price
    expect(compareGroup(group([p("T", 10), p("A", 1), p("B", 1)]), "T").refWarning).toEqual({});
    expect(compareGroup(group([p("T", 100), p("A", 1)]), "T").refWarning).toEqual({});
  });
  it("has no headline, but the cheaper options are still listed; another product keeps its headline", () => {
    const c = compareGroup(g, "HIGH");
    expect([c.bestSavingId, c.bestAnyId]).toEqual([null, null]);
    expect(c.tier2.map((a) => a.product.id)).toEqual(["A", "B", "C"]);
    expect(compareGroup(g, "C").bestAnyId).toBe("JA");
  });
  it("an official price is never flagged", () => {
    expect(compareGroup(group([p("JA", 90, "pmbi"), p("A", 1), p("B", 1), p("C", 1)]), "JA").refWarning).toEqual({});
  });
  it("read aloud: the warning, no saving, and not 'no cheaper product was found'", () => {
    const said = comparisonSpeech("en", compareGroup(g, "HIGH"));
    expect(said).toContain(en["product.unusualHigh"]);
    expect(said).not.toContain(en["speech.noCheaper"]);
    expect(said).not.toMatch(/less per|saving of/);
  });
  it("My list makes no saving from it until the person types what they pay", () => {
    expect(readFileSync("src/pages/MyList.tsx", "utf8")).toContain("|| Boolean(r.high && !own)");
  });
});

describe("the whole catalogue", () => {
  it("no headline says 100% or more, and none is measured against an unusually high price", async () => {
    let headlines = 0, high = 0;
    for (const f of readdirSync("public/data/shards")) {
      const file = json<ShardFile>(`public/data/shards/${f}`);
      for (const [key, raw] of Object.entries(file.g)) {
        const prices = raw[4].map((i) => Number(i[7]) / Number(i[5])).filter((x) => x > 0);
        // only groups with a wide spread can round to 100% or hold a price over 10 times the middle
        if (prices.length < 2 || Math.max(...prices) < 10 * Math.min(...prices)) continue;
        const grp = (await reader.group(key))!;
        const top = [...grp.products].filter((x) => x.source === "brand" && x.unitPrice !== null).sort((a, b) => b.unitPrice! - a.unitPrice!).slice(0, 3);
        for (const ref of top) {
          const c = compareGroup(grp, ref.id);
          if (c.refWarning.unusuallyHigh) { high++; expect([c.bestSavingId, c.bestAnyId], ref.name).toEqual([null, null]); }
          for (const a of [...c.tier2, ...c.tier3.janAushadhi, ...c.tier3.chains]) if (a.savingPercent !== null && a.savingPercent >= 100) throw new Error(`${ref.name}: ${a.product.name} ${a.savingPercent}%`);
          if (c.bestSavingId) headlines++;
        }
      }
    }
    expect(high).toBeGreaterThan(100);
    expect(headlines).toBeGreaterThan(100);
  }, 120_000);
});

describe("percentages and per-unit prices", () => {
  it("'100% less' would mean free", () => {
    expect(percentLess(57.33, 57.5)).toBe(99);
    expect(percentLess(5, 5)).toBe(100);
    expect(percentLess(1, 4)).toBe(25);
    expect(savings({ yourPrice: 1000, yourQty: 1, officialPerUnit: 1 })).toMatchObject({ percent: 99 });
  });
  it("29.90 for 30 is shown with paise", () => {
    expect(rupeesPerUnit(29.9 / 30)).toBe("₹1.00");
    for (const f of ["pages/Product", "pages/MyList", "components/TierView", "components/SearchCards", "components/SavingsSummary", "components/LiveResults"])
      expect(readFileSync(`src/${f}.tsx`, "utf8"), f).not.toContain("rupeesShort");
  });
});

describe("a name in Hindi or Marathi letters is never 'not in our list'", () => {
  it.each(["डोलो", "डोलो 650", "पैरासिटामोल", "पॅरासिटामॉल 500 mg", "पैन 40", "டோலோ", "650", "10 mg"])("%s can't be searched", (q) => expect(cannotSearch(q)).toBe(true));
  it.each(["dolo 650", "Dolo डोलो", "bp"])("%s can", (q) => expect(cannotSearch(q)).toBe(false));
  it("tells other letters from English ones, accents and signs", () => {
    expect(["डोलो 650", "டோலோ"].map(otherScript)).toEqual([true, true]);
    expect(["650", "café", "10 µg", "“dolo”"].map(otherScript)).toEqual([false, false, false, false]);
  });
});

describe("wording", () => {
  const keys = ["saving.unusualHigh", "price.unusualHighRule", "product.unusualHigh", "list.unusualHigh", "list.typeYourPrice", "search.typeLatin", "search.typeLatinHow", "store.notByPin"] as const;
  it("is in three languages and on the language review sheet, awaiting review", () => {
    const csv = readFileSync("docs/qa/round2/review-package/language-review-package.csv", "utf8");
    for (const k of keys) {
      expect(new Set([en[k], hi[k], mr[k]]).size, k).toBe(3);
      expect(csv, k).toMatch(new RegExp(`,${k.replace(".", "\\.")},.*batch 7A\\): new\\. AWAITING NATIVE-SPEAKER REVIEW`));
    }
  });
});
