import { describe, expect, it } from "vitest";
import { createSearch, normaliseQuery } from "../src/lib/search";
import { sampleCatalog } from "./helpers";

const index = createSearch(sampleCatalog);
const names = (q: string) => index.search(q).map((m) => m.name);

describe("search", () => {
  it("finds by ingredient, by a part of the name, and with a strength", () => {
    expect(names("paracetamol")).toEqual(expect.arrayContaining(["Paracetamol Tablets IP 500 mg", "Paracetamol Tablets IP 650 mg"]));
    expect(names("paracet")[0]).toMatch(/Paracetamol/);
    expect(names("paracetamol 650")[0]).toBe("Paracetamol Tablets IP 650 mg");
    expect(names("paracetamol500mg")).toContain("Paracetamol Tablets IP 500 mg");
  });

  it("forgives typos and everyday spellings", () => {
    expect(names("paracetmol")).toContain("Paracetamol Tablets IP 500 mg");
    expect(names("acetaminophen")).toContain("Paracetamol Tablets IP 500 mg");
    expect(names("amoxicillin")).toContain("Amoxycillin Capsules IP 500 mg");
    expect(names("vitamin d3")).toContain("Cholecalciferol Granules 60000 IU");
    expect(names("pantaprazole")).toContain("Pantoprazole Gastro-resistant Tablets IP 40 mg");
  });

  it("finds by group", () => {
    expect(names("anti-diabetic").length).toBeGreaterThan(2);
  });

  it("returns nothing for brand names it doesn't know, rather than guessing", () => {
    expect(names("Pan 40")).toEqual([]);
    expect(names("zzzzqq")).toEqual([]);
    expect(names("a")).toEqual([]);
    expect(names("")).toEqual([]);
  });

  it("cleans the query", () => {
    expect(normaliseQuery("  Paracetamol500MG  TABS ")).toBe("paracetamol 500 mg tablet");
    expect(normaliseQuery("Vit D3")).toBe("cholecalciferol");
  });
});
