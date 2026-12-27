// QA batch 5B (deep QA of 27 Dec 2026): private pages, the PIN, and clearer choices.
import { readFileSync } from "node:fs";
import { pathToRegexp } from "path-to-regexp";
import { describe, expect, it } from "vitest";
import { listingKey, withoutCopies } from "../src/lib/brandKey";
import { groupCounts } from "../src/lib/catalog";
import { compareGroup } from "../src/lib/compare";
import { data } from "../src/lib/data";
import { claimMonths, householdLine, householdSummary, type HouseholdInput, type PricePoint } from "../src/lib/household";
import { DICTS, translate, unitName, unitNames } from "../src/lib/i18n";
import { householdSpeech } from "../src/lib/speech";
import type { Product, ProductGroup } from "../src/lib/shardTypes";

type Header = { source: string; has?: { type: string; key: string }[]; headers: { key: string; value: string }[] };
const vercel = JSON.parse(readFileSync("vercel.json", "utf8")) as { headers: Header[] };
/** What Vercel would send for an address */
const noindex = (address: string) => {
  const url = new URL(address, "https://x.test");
  return vercel.headers.some((h) => h.headers.some((x) => x.key === "X-Robots-Tag" && x.value === "noindex")
    && pathToRegexp(h.source).test(url.pathname) && (h.has ?? []).every((c) => c.type === "query" && url.searchParams.has(c.key)));
};

describe("D5: pages about a person's medicines or place are kept out of search engines", () => {
  it.each(["/search", "/search?q=tramadol", "/stores", "/stores?pin=411001", "/list", "/list/print", "/lookup?q=x", "/check?c=Tramadol 50 mg&d=2"])("%s is noindex", (a) => expect(noindex(a)).toBe(true));
  it.each(["/", "/check", "/about", "/privacy", "/conditions/thyroid", "/m/ja-28", "/p/vd/br-4oid1e", "/coverage"])("%s can be listed", (a) => expect(noindex(a)).toBe(false));
  it("robots.txt doesn't block them, or a crawler would never see the noindex", () => {
    expect(readFileSync("public/robots.txt", "utf8").match(/^Disallow: .*$/gm)).toEqual(["Disallow: /api/"]);
  });
  it("the sitemap names no page that asks not to be listed", () => {
    const paths = [...readFileSync("public/sitemap.xml", "utf8").matchAll(/<loc>https:\/\/[^/]+([^<]*)<\/loc>/g)].map((m) => m[1]);
    expect(paths.length).toBeGreaterThan(2000);
    expect(paths.filter(noindex)).toEqual([]);
  });
});

const at = (unitPrice: number, month?: string): PricePoint => ({ name: "x", unitPrice, unitType: "tablet", month });
const line = (o: Partial<HouseholdInput>): HouseholdInput => ({ current: at(4, "2022-11"), brand: null, generic: null, unitsPerMonth: 30, choice: "current", ...o });

describe("My list: Jan Aushadhi is offered even when a chain is cheaper", () => {
  it("is a choice of its own, and 'generic' still means the cheapest", () => {
    const i = line({ generic: at(1, "2022-11"), janAushadhi: at(1.5, "2026-12") });
    expect(householdLine({ ...i, choice: "generic" }).monthlySaving).toBe(90);
    expect(householdLine({ ...i, choice: "janaushadhi" }).monthlySaving).toBe(75);
    expect(householdLine({ ...i, choice: "janaushadhi" }).potentialMonthlySaving).toBe(90);
  });
});

describe("D8: the savings claim says which months its prices are from", () => {
  it("names both months when official and brand prices are mixed", () => {
    expect(claimMonths([line({ generic: at(1, "2026-12") })])).toEqual(["2022-11", "2026-12"]);
  });
  it("leaves out a price the person typed, and medicines that add nothing to the claim", () => {
    expect(claimMonths([line({ current: at(4), generic: at(1, "2026-12") })])).toEqual(["2026-12"]);
    expect(claimMonths([line({}), line({ generic: at(1, "2026-12"), unitsPerMonth: null }), line({ generic: at(1, "2026-12"), careful: true })])).toEqual([]);
  });
  it("is said aloud too, beside the saving", () => {
    const s = householdSummary([householdLine(line({ generic: at(1, "2026-12"), choice: "generic" }))]);
    expect(householdSpeech("en", s, ["Nov 2022", "Dec 2026"])).toContain("Nov 2022, Dec 2026");
    expect(householdSpeech("en", s)).not.toContain("listed prices of");
  });
});

describe("an exact copy of a listing is shown and counted once", () => {
  const p = (id: string, name: string, mrp: number, pack = "strip of 10 tablets", maker = "Talent India"): Product =>
    ({ id, source: "brand", name, manufacturer: maker, unitSize: pack, unitCount: 10, unitType: "tablet", mrp, unitPrice: mrp / 10 }) as Product;
  const products = [p("a", "Zolent 0.25mg/20mg Tablet", 60), p("b", "Zolent 0.25 mg/20 mg Tablet", 60), p("c", "Zolent 0.25mg/20mg Tablet", 80, "strip of 15 tablets"), p("d", "Other", 50), p("e", "Zolent 0.25mg/20mg Tablet", 60, "strip of 10 tablets", "Someone Else")];
  const group = { key: "k", descriptor: "x=1 mg | tablet | immediate", form: "tablet", release: "immediate", nti: false, products } as unknown as ProductGroup;
  const ids = (ref: string | null) => compareGroup(group, ref).tier2.map((a) => a.product.id).sort();
  it("an exact copy is listed once; another pack, price or maker stays", () => {
    expect(ids(null)).toEqual(["a", "c", "d", "e"]);
  });
  it("a product's own copy isn't offered as another brand", () => {
    expect(ids("b")).toEqual(["c", "d", "e"]);
    expect(ids("a")).toEqual(["c", "d", "e"]);
  });
  it("a decimal point is part of the name, and a count is of products, not of brands", () => {
    expect(withoutCopies(products)).toHaveLength(4);
    expect(listingKey({ ...products[0], name: "Vitel 2.5mg" })).not.toBe(listingKey({ ...products[0], name: "Vitel 25mg" }));
    expect(DICTS.en["search.brandCount"]).toBe("{n} branded products with exactly this composition");
  });
});

describe("coverage groups", () => {
  it("no two rows differ only in capitals, and no medicine is lost", () => {
    const names = data.groups.map((g) => g.group.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
    expect(groupCounts(data.catalog).reduce((n, g) => n + g.total, 0)).toBe(data.catalog.length);
  });
});

describe("wording", () => {
  const src = (f: string) => readFileSync(f, "utf8");
  it("says tablets for two, tablet for one", () => {
    expect(translate("en", "list.perDay", { n: 2, unit: unitNames("en", "tablet") })).toBe("2 tablets a day");
    expect(translate("en", "list.perDay", { n: 1, unit: unitName("en", "tablet") })).toBe("1 tablet a day");
    for (const u of ["tablet", "capsule", "ml", "g", "vial", "sachet", "dose", "unit"]) for (const l of ["en", "hi", "mr"] as const) expect(unitNames(l, u), `${l} ${u}`).not.toMatch(/^units\./);
  });
  it("section headings carry no number that reads like a count", () => {
    expect(src("src/components/TierView.tsx")).not.toContain("tier-num");
  });
  it("every new or changed string is on the language review sheet, awaiting review", () => {
    const csv = src("docs/qa/round2/review-package/language-review-package.csv");
    const keys = ["units.tablet", "units.capsule", "units.ml", "units.g", "units.vial", "units.sachet", "units.dose", "units.unit", "search.brandCountOne", "search.brandCount", "search.allBrands", "tiers.establishedCount", "list.janAushadhiNone", "household.dates", "store.kendraCount", "coverage.noPriceNote", "about.privacy.stores"];
    for (const k of keys) {
      for (const l of ["en", "hi", "mr"] as const) expect(DICTS[l][k], `${l} ${k}`).toBeTruthy();
      expect(csv, k).toMatch(new RegExp(`,${k.replace(/\./g, "\\.")},.*batch 5B\\): (new|wording changed)\\. AWAITING NATIVE-SPEAKER REVIEW`));
    }
    for (const k of ["privacy.device", "privacy.location"]) expect(csv, k).toMatch(new RegExp(`,${k.replace(".", "\\.")} .*batch 5B\\): wording changed\\. AWAITING`));
  });
});
