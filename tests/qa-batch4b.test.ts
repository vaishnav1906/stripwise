// QA batch 4B (verdict after round 3): finding medicines. Salt words that don't change the medicine are optional,
// "syrup" finds suspensions and drops, combinations-only answers are named, word order, form words with brand names,
// duplicate names merged, and liquid strengths per 5 ml.
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { per5ml } from "../src/components/SearchCards";
import { genericBrandCounts } from "../scripts/ingest/shards";
import { compareGroup } from "../src/lib/compare";
import { data } from "../src/lib/data";
import { DICTS } from "../src/lib/i18n";
import { isOptionalSaltWord } from "../src/lib/normalise";
import { findBrands, isWholeWordMatch, mergePacks, productQuery, splitFormWord } from "../src/lib/searchIntent";
import { createShardReader } from "../src/lib/shards";

const reader = createShardReader(async (p) => JSON.parse(readFileSync(p, "utf8")), "public/data");
const names = (q: string, n = 40) => data.search.search(q, n).map((m) => m.name);

describe("salt words (verdict item 3)", () => {
  it("a salt word that doesn't change the medicine is optional: the plain official product is found and comes first", () => {
    for (const q of ["amlodipine besilate 5", "amlodipine besylate 5mg"]) expect(names(q)[0], q).toBe("Amlodipine Tablets IP 5mg");
    expect(names("metformin hydrochloride 500")[0]).toBe("Metformin Hydrochloride Tablets IP 500mg");
  });

  it("a salt word that does change it still decides: diclofenac potassium is never answered with diclofenac sodium", () => {
    expect(isOptionalSaltWord("diclofenac", "potassium")).toBe(false);
    expect(isOptionalSaltWord("amlodipine", "besilate")).toBe(true);
    expect(isOptionalSaltWord("metformin", "hydrochloride")).toBe(true);
    const r = names("diclofenac potassium 50");
    expect(r.length).toBeGreaterThan(0);
    for (const n of r) expect(n.toLowerCase()).toContain("potassium");
  });
});

describe("combinations only (verdict item 3)", () => {
  it("says so when every official product with the ingredient also has others", () => {
    expect(data.search.combinationsOnly("diclofenac potassium 50")).toBe(true);
  });

  it("doesn't, when a single-ingredient product is among the results", () => {
    for (const q of ["paracetamol 650", "amlodipine besilate 5", "pantoprazole 40", "atorvastatin 10", "metformin 500"]) {
      expect(data.search.combinationsOnly(q), q).toBe(false);
    }
  });

  it("the page shows the note", () => {
    expect(readFileSync("src/pages/Search.tsx", "utf8")).toContain('data-testid="combinations-only"');
  });
});

describe("oral liquids (verdict item 4)", () => {
  it("'paracetamol syrup' finds the plain paracetamol suspensions and drops, not only a combination syrup", () => {
    const r = names("paracetamol syrup");
    expect(r).toContain("Paracetamol Paediatric Oral Suspension IP 125 mg per 5 ml");
    expect(r).toContain("Paracetamol Oral Suspension IP 250mg per 5ml");
    expect(r).toContain("Paracetamol Drops 100 mg per ml");
    // single-ingredient products before combinations
    expect(r.indexOf("Paracetamol Oral Suspension IP 250mg per 5ml")).toBeLessThan(r.findIndex((n) => /chlorpheniramine/i.test(n)));
  });

  it("never offers eye, ear or nose drops for a syrup", () => {
    for (const q of ["paracetamol syrup", "cetirizine syrup", "ofloxacin suspension"]) {
      for (const n of names(q)) expect(n, q).not.toMatch(/\b(eye|ear|nasal|ophthalmic)\b/i);
    }
  });

  it("eye drops are still found when asked for", () => {
    expect(names("timolol eye drops")[0]).toMatch(/Timolol.*Eye Drops/);
  });

  it("syrups and suspensions show their strength per 5 ml (the label's way), drops per ml", () => {
    expect(per5ml("Paracetamol 24 mg/ml", "suspension")).toBe("Paracetamol 120 mg/5 ml");
    expect(per5ml("Paracetamol 31.25 mg/ml", "suspension")).toBe("Paracetamol 156.25 mg/5 ml");
    expect(per5ml("Paracetamol 100 mg/ml", "drops")).toBe("Paracetamol 100 mg/ml");
    expect(per5ml("Paracetamol 650 mg", "tablet")).toBe("Paracetamol 650 mg");
  });
});

describe("brand names with a form word, word order, duplicates (verdict items 4, medium)", () => {
  it("'calpol syrup' answers with Calpol's liquids; its tablets are other names, not matches", async () => {
    expect(splitFormWord("syrup")).toBeNull();
    expect(splitFormWord("dolo 650")).toBeNull();
    const r = await findBrands("calpol syrup", reader.searchNames);
    expect(r.exact.length).toBeGreaterThan(0);
    for (const h of r.exact) expect(["suspension", "syrup", "drops"]).toContain(h.form);
    expect(r.rest.some((h) => h.form === "tablet")).toBe(true);
  });

  it("a brand not made in the form asked for has no exact answer", async () => {
    const r = await findBrands("dolo cream", reader.searchNames);
    expect(r.exact).toEqual([]);
    expect(r.rest.length).toBeGreaterThan(0);
  });

  it("a full name with the form word inside it finds that product (the first version of this batch lost these)", async () => {
    for (const q of ["Divagest 300mg Tablet SR", "Bupro 150mg Tablet SR", "Omnacortil 5 Tablet DT", "Doxypal 100mg Capsule DR", "MCM Gel Eye Drop"]) {
      const pq = productQuery(q);
      const r = await findBrands(pq.kind === "none" ? q : pq.text, reader.searchNames);
      expect(r.exact.map((h) => h.name), q).toContain(q);
    }
  });

  it("across the catalogue, a form word never stops a brand's own full name from finding it", async () => {
    // every 40th brand name; compared with a plain name search, which is what production does
    const all: string[] = [];
    for (const f of readdirSync("public/data/names")) {
      const d = JSON.parse(readFileSync(`public/data/names/${f}`, "utf8")) as { n?: unknown };
      if (Array.isArray(d.n)) for (const e of d.n as string[][]) all.push(e[0]);
    }
    const sample = all.sort().filter((_, i) => i % 40 === 0);
    expect(sample.length).toBeGreaterThan(3000);
    const lost: string[] = [];
    for (const name of sample) {
      const pq = productQuery(name);
      if (pq.kind !== "name") continue;
      const plain = (await reader.searchNames(pq.text, 40)).filter((h) => isWholeWordMatch(h.name, pq.text)).map((h) => h.id).sort();
      const got = (await findBrands(pq.text, reader.searchNames)).exact.map((h) => h.id).sort();
      if (plain.length > 0 && JSON.stringify(plain) !== JSON.stringify(got)) lost.push(name);
    }
    expect(lost).toEqual([]);
  }, 60_000);

  it("a strength typed before the name is moved after it ('650 dolo' is 'dolo 650')", () => {
    expect(productQuery("650 dolo")).toEqual({ kind: "name", text: "dolo 650" });
    expect(productQuery("40 pan")).toEqual({ kind: "name", text: "pan 40" });
    expect(productQuery("500 mg paracetamol")).toEqual({ kind: "name", text: "paracetamol 500 mg" });
    expect(productQuery("3 in 1")).toEqual({ kind: "name", text: "3 in 1" });
    expect(productQuery("10 mg").kind).toBe("none");
  });

  it("another pack of the same product is merged (Dolo 500: strips of 10 and 15)", async () => {
    const { exact } = await findBrands("dolo 500", reader.searchNames);
    const merged = await mergePacks(exact, reader.product);
    const dolo = merged.filter((h) => h.name === "Dolo 500 Tablet");
    expect(dolo).toHaveLength(1);
    expect([dolo[0].pack, ...dolo[0].otherPacks].sort()).toEqual(["strip of 10 tablets", "strip of 15 tablets"]);
  });

  it("the same name with another strength, or from another maker, is never merged away", async () => {
    // Bevacizab Injection is both 100 mg and 400 mg; Abitor 20mg Tablet has two makers
    const compositions = async (q: string) => {
      const merged = await mergePacks((await findBrands(q, reader.searchNames)).exact, reader.product);
      return Promise.all(merged.map(async (h) => (await reader.product(h.id, h.shard))!));
    };
    const beva = await compositions("bevacizab injection");
    expect(new Set(beva.map((x) => x.group.descriptor.split(" | ")[0]))).toEqual(new Set(["bevacizumab=100 mg", "bevacizumab=400 mg"]));
    const abitor = await compositions("abitor 20mg tablet");
    expect(new Set(abitor.map((x) => x.product.manufacturer)).size).toBeGreaterThan(1);
  });

  it("when the data can't be read (offline), nothing is merged", async () => {
    const { exact } = await findBrands("dolo 500", reader.searchNames);
    const merged = await mergePacks(exact, () => Promise.reject(new Error("offline")));
    expect(merged).toHaveLength(exact.length);
  });
});

describe("brands in ingredient searches, composition on brand cards (verdict items 1, 3)", () => {
  it("generic cards show their cheapest brands, never a price with a warning, and link to all of them", () => {
    const src = readFileSync("src/components/SearchCards.tsx", "utf8");
    expect(src).toContain("!a.unusuallyCheap && !a.conflictRange");
    expect(src).toContain("compareGroup(group, m.id)"); // same rules as the comparison, release labels included
    expect(src).toContain("if (!live || !group || group.review"); // a composition under review shows no brands
  });

  it("the brand count on every generic's card is the number the comparison lists as the same, release labels included", async () => {
    const shipped = (JSON.parse(readFileSync("public/data/generic-brands.json", "utf8")) as { c: Record<string, number> }).c;
    const files = new Map(readdirSync("public/data/shards").map((f) => [f, readFileSync(`public/data/shards/${f}`, "utf8")]));
    expect(shipped).toEqual(genericBrandCounts(files));
    for (const m of data.catalog) {
      const group = m.canonicalKey ? await reader.group(m.canonicalKey) : null;
      if (!group || !group.products.some((p) => p.id === m.id)) continue;
      expect(shipped[m.id] ?? 0, m.name).toBe(compareGroup(group, m.id).tier2.length);
    }
  }, 60_000);

  it("brand cards show composition and maker", () => {
    expect(readFileSync("src/pages/Search.tsx", "utf8")).toContain("<BrandComposition id={h.id} shard={h.shard} />");
  });
});

describe("new wording", () => {
  it("exists in English, Hindi and Marathi with the same placeholders, and is on the review sheet", () => {
    const sheet = readFileSync("docs/qa/round2/review-package/language-review-package.csv", "utf8");
    const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
    for (const k of ["search.alsoPacks", "search.combinationsOnly", "search.cheapestBrands", "search.allBrands"]) {
      for (const lang of ["en", "hi", "mr"] as const) expect(DICTS[lang][k], `${lang} ${k}`).toBeTruthy();
      expect(vars(DICTS.hi[k])).toBe(vars(DICTS.en[k]));
      expect(vars(DICTS.mr[k])).toBe(vars(DICTS.en[k]));
      expect(sheet, k).toMatch(new RegExp(`,${k.replace(/\./g, "\\.")},.*batch 4B\\): new\\. AWAITING NATIVE-SPEAKER REVIEW`));
    }
  });
});
