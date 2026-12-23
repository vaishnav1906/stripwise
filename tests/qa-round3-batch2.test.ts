// QA round 3, batch 2 (23 Dec 2026): search relevance. Real data.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { data } from "../src/lib/data";
import { sortBrands } from "../src/lib/searchIntent";
import { createShardReader } from "../src/lib/shards";

const names = (q: string) => data.search.search(q).map((m) => m.name);

describe("generic results: what was asked for, in a sensible order", () => {
  it("an ingredient on its own lists tablets before the injection, and never a lookalike ingredient", () => {
    const r = names("pantoprazole");
    expect(r[0]).toMatch(/Pantoprazole Gastro Resistant Tablets/);
    expect(r.findIndex((n) => /Injection/.test(n))).toBeGreaterThan(r.findIndex((n) => /Tablets IP 20mg/.test(n)));
    expect(r.some((n) => /Lansoprazole/i.test(n))).toBe(false);
  });
  it("a form typed is respected: pantoprazole injection", () => {
    expect(names("pantoprazole injection")[0]).toBe("Pantoprazole Injection 40mg");
  });
  it("plain before combinations for one ingredient", () => {
    const r = data.search.search("losartan");
    const firstCombo = r.findIndex((m) => m.parsed.components.length > 1);
    expect(r.slice(0, firstCombo).every((m) => m.parsed.components.length === 1)).toBe(true);
    expect(r.slice(firstCombo).every((m) => m.parsed.components.length > 1)).toBe(true);
  });
  it("release abbreviations pick the release type: metformin 500 sr is the prolonged-release tablet", () => {
    const r = data.search.search("metformin 500 sr");
    expect(r[0].name).toBe("Metformin Hydrochloride Prolonged release Tablets IP 500 mg");
    expect(r.every((m) => m.parsed.release === "sustained")).toBe(true);
  });
  it("vitamin B12 finds both forms, the plain methylcobalamin tablet first", () => {
    expect(names("vit b12")[0]).toBe("Methylcobalamin Tablet 1500mcg");
    expect(names("vit b12").some((n) => /cyanocobalamin/i.test(n))).toBe(true);
  });
  it("a loose match says what it was taken to mean; an exact one says nothing", () => {
    expect(data.search.correction("paracetmol 650")).toBe("paracetamol 650");
    expect(data.search.correction("paracetamol 650")).toBeNull();
    expect(data.search.correction("pantoprazole")).toBeNull();
  });
});

describe("brand order", () => {
  it("tablets by strength first, liquids next, the infusion last", () => {
    const hits = ["Dolo 1000mg Infusion", "Dolo 1000mg Tablet", "Dolo 120 Suspension", "Dolo 500 Tablet", "Dolo 650 Tablet"].map((name) => ({
      name, form: /Infusion/.test(name) ? "infusion" : /Suspension/.test(name) ? "suspension" : "tablet",
    }));
    expect(sortBrands(hits).map((h) => h.name)).toEqual(["Dolo 500 Tablet", "Dolo 650 Tablet", "Dolo 1000mg Tablet", "Dolo 120 Suspension", "Dolo 1000mg Infusion"]);
  });
});

describe("brand counts on generic results", () => {
  const counts = JSON.parse(readFileSync("public/data/generic-brands.json", "utf8")).c as Record<string, number>;
  it("Paracetamol 650 (ja-511) counts every brand in its group", async () => {
    const r = createShardReader(async (p) => JSON.parse(readFileSync(p, "utf8")), "public/data");
    const found = await r.product("br-4oid1e", "vd"); // Dolo 650, same group
    const brands = found!.group.products.filter((p) => p.source === "brand").length;
    expect(counts["ja-511"]).toBe(brands);
  });
  it("only official generics, never a brand id", () => {
    expect(Object.keys(counts).every((k) => k.startsWith("ja-"))).toBe(true);
  });
});
