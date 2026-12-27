// QA batch 4A (verdict after round 3): release labels kept apart, "not medical advice" next to savings, an honest
// headline label, and a privacy notice that says searches and PIN codes are in the page address.
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compareGroup } from "../src/lib/compare";
import { DICTS } from "../src/lib/i18n";
import { releaseLabel } from "../src/lib/releaseLabel";
import type { Product, ProductGroup, ShardFile } from "../src/lib/shardTypes";

const product = (id: string, name: string, mrp: number, source: Product["source"] = "brand"): Product => ({
  id, source, name, manufacturer: "Maker", unitSize: "strip of 10 tablets", unitCount: 10, unitType: "tablet", mrp, unitPrice: mrp / 10,
});
const metformin500: ProductGroup = {
  key: "k", descriptor: "metformin=500 mg | tablet | sustained", form: "tablet", release: "sustained", nti: false,
  products: [
    product("glycomet", "Glycomet 500 SR Tablet", 47.7),
    product("sr1", "Metswift 500mg Tablet SR", 20),
    product("sr2", "Zoform-SR 500 Tablet", 25),
    product("xl", "Zinimet 500mg Tablet XL", 18),
    product("xr", "Metvomin 500mg Tablet XR", 19),
    product("er", "Ozomet 500 Tablet ER", 21),
    product("pr", "K-Met 500mg Tablet PR", 22),
    product("ja", "Metformin Hydrochloride Prolonged release Tablets IP 500 mg", 12, "pmbi"),
  ],
};

describe("release labels (verdict item 2)", () => {
  it("reads the label a name carries, spelled out or abbreviated", () => {
    expect(releaseLabel("Glycomet 500 SR Tablet")).toBe("SR");
    expect(releaseLabel("Zoform-SR 500 Tablet")).toBe("SR");
    expect(releaseLabel("Metformin Hydrochloride Prolonged release Tablets IP 500 mg")).toBe("PR");
    expect(releaseLabel("Metformin Sustained Release 500 mg")).toBe("SR");
    expect(releaseLabel("Metformin Extended-release 1000")).toBe("ER");
    expect(releaseLabel("Protol-XL100 Tablet")).toBe("XL");
    expect(releaseLabel("Zinimet 500mg Tablet XL")).toBe("XL");
    expect(releaseLabel("Metvomin 500mg Tablet XR")).toBe("XR");
    expect(releaseLabel("Panace DSR 30mg/40mg Capsule")).toBe("SR");
    expect(releaseLabel("Rabcro ISR 20mg/150mg Tablet")).toBe("SR");
    expect(releaseLabel("Buffet-DXR 20mg/40mg Capsule")).toBe("XR");
    expect(releaseLabel("Crina-NCR 10mg Tablet")).toBe("CR");
    expect(releaseLabel("Dilpra-OD 750 Tablet")).toBe("OD");
    expect(releaseLabel("Pregnin Retard 10mg Tablet")).toBe("Retard");
    expect(releaseLabel("Dolo 650 Tablet")).toBeNull();
  });

  it("reads a label for nearly every modified-release product in the data (at most 0.5% unlabelled)", () => {
    let all = 0;
    let none = 0;
    for (const f of readdirSync("public/data/shards")) {
      const shard = JSON.parse(readFileSync(`public/data/shards/${f}`, "utf8")) as ShardFile;
      for (const g of Object.values(shard.g)) {
        if (g[2] !== "sustained") continue;
        for (const item of g[4]) {
          all++;
          if (releaseLabel(item[2]) === null) none++;
        }
      }
    }
    expect(all).toBeGreaterThan(10000);
    expect(none / all).toBeLessThan(0.005);
  });

  it("Glycomet 500 SR: only SR products are listed as the same; XL, XR, ER and PR are listed apart", () => {
    const c = compareGroup(metformin500, "glycomet");
    expect(c.releaseLabel).toBe("SR");
    expect(c.tier2.map((a) => a.product.id).sort()).toEqual(["sr1", "sr2"]);
    expect(c.tier3.janAushadhi).toEqual([]);
    expect(c.otherRelease.map((a) => [a.product.id, a.otherLabel])).toEqual([
      ["ja", "PR"], ["xl", "XL"], ["xr", "XR"], ["er", "ER"], ["pr", "PR"],
    ]);
  });

  it("products with another release label never carry a saving or the badge", () => {
    const c = compareGroup(metformin500, "glycomet");
    for (const a of c.otherRelease) {
      expect(a.comparable).toBe(false);
      expect(a.savingPerUnit).toBeNull();
      expect(a.savingPercent).toBeNull();
    }
    expect(c.bestSavingId).toBeNull();
  });

  it("the official prolonged-release generic is the reference: PR brands are the same, SR ones apart", () => {
    const c = compareGroup(metformin500, "ja");
    expect(c.releaseLabel).toBe("PR");
    expect(c.tier2.map((a) => a.product.id)).toEqual(["pr"]);
    expect(c.otherRelease.map((a) => a.product.id)).toContain("glycomet");
  });

  it("with no product to compare with, the label typed decides (Check page)", () => {
    const c = compareGroup(metformin500, null, { releaseLabel: "XR" });
    expect(c.tier2.map((a) => a.product.id)).toEqual(["xr"]);
    expect(c.otherRelease).toHaveLength(7); // every product but the XR one, Glycomet included
  });

  it("immediate-release groups are not split", () => {
    const g: ProductGroup = { ...metformin500, release: "immediate", products: metformin500.products.map((p) => ({ ...p, name: p.name.replace(/\b(SR|XL|XR|ER|PR)\b|Prolonged release/g, "") })) };
    const c = compareGroup(g, "glycomet");
    expect(c.otherRelease).toEqual([]);
    expect(c.tier2.length + c.tier3.janAushadhi.length).toBe(7);
  });

  it("the page no longer says 'only the same release type is listed' while listing other labels", () => {
    expect(DICTS.en["caution.release"]).toMatch(/same release label/);
    expect(DICTS.en["caution.release"]).toMatch(/listed separately/);
  });
});

describe("headline and saved list (verdict: Alice and Anglopar)", () => {
  it("the badge no longer says 'Lowest listed price' when a cheaper, flagged price is listed above it", () => {
    expect(DICTS.en["saving.best"]).toBe("Cheapest without a price warning");
  });

  it("My list skips flagged prices when it suggests a cheaper option, and warns about a flagged saved product", () => {
    const src = readFileSync("src/pages/MyList.tsx", "utf8");
    expect(src).toContain("!a.unusuallyCheap && !a.conflictRange");
    expect(src).toContain('data-testid="list-unusual"');
  });
});

describe("not medical advice, next to every saving (verdict item 5)", () => {
  it("the note is in the product headline, the savings summary, My list's total and the comparison list", () => {
    expect(readFileSync("src/pages/Product.tsx", "utf8")).toMatch(/product\.less[\s\S]{0,120}<AdviceNote \/>/);
    expect(readFileSync("src/components/SavingsSummary.tsx", "utf8")).toContain("<AdviceNote />");
    expect(readFileSync("src/pages/MyList.tsx", "utf8")).toContain("<AdviceNote />");
    expect(readFileSync("src/components/TierView.tsx", "utf8")).toContain("<AdviceNote />");
  });
});

describe("privacy notice (verdict item 6)", () => {
  const privacy = readFileSync("src/pages/Privacy.tsx", "utf8");

  it("no longer says a typed PIN stays on the device", () => {
    expect(privacy).not.toContain("A PIN code you type stays on your device");
    for (const lang of ["en", "hi", "mr"] as const) expect(DICTS[lang]["about.privacy.stores"]).not.toMatch(/stays on this device|इसी डिवाइस पर रहता है|याच डिव्हाइसवर राहतो/);
  });

  // changed in batch 5B (27 Dec 2026): a typed PIN is no longer put in the address, so the notice no longer says it is
  it("says searches are in the page address and reach the host when opened, reloaded or shared", () => {
    expect(privacy).toContain("(for example ?q=dolo)");
    expect(privacy).toMatch(/opened, reloaded or shared, it reaches our host \(Vercel\)/);
    expect(privacy).toContain('PRIVACY_UPDATED = "2026-12-27"');
  });
});

describe("new wording", () => {
  const keys = ["advice.short", "tiers.otherRelease", "tiers.otherReleaseNote", "tiers.otherReleaseNoteNoLabel", "tiers.labelNone", "check.otherRelease", "product.cheaperFlagged", "list.unusualPrice"];
  it("exists in English, Hindi and Marathi with the same placeholders, and is on the review sheet", () => {
    const sheet = readFileSync("docs/qa/round2/review-package/language-review-package.csv", "utf8");
    const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
    for (const k of keys) {
      for (const lang of ["en", "hi", "mr"] as const) expect(DICTS[lang][k], `${lang} ${k}`).toBeTruthy();
      expect(vars(DICTS.hi[k])).toBe(vars(DICTS.en[k]));
      expect(vars(DICTS.mr[k])).toBe(vars(DICTS.en[k]));
      expect(sheet, k).toMatch(new RegExp(`,${k.replace(/\./g, "\\.")},.*batch 4A\\): new\\. AWAITING NATIVE-SPEAKER REVIEW`));
    }
  });
});
