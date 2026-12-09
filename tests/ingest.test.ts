import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { rowsFromCsv } from "../scripts/build-data";
import { rowsFromBrandCsv } from "../scripts/ingest/brands";
import { runPipeline } from "../scripts/ingest/pipeline";

const fx = (f: string) => readFileSync(`data/fixtures/${f}`, "utf8");
const pmbi = rowsFromCsv(fx("sample.csv"));
const run = () =>
  runPipeline({
    pmbi: { rows: pmbi, asOf: "2026-12-09", sourceName: "PMBI fixture" },
    brands: { text: fx("brands_spec.csv"), sourceName: "brands", sourceDate: "2026-01-01" },
    chains: { text: fx("chains.csv"), sourceName: "chains", sourceDate: "2026-02-01" },
    ceilings: { text: fx("nppa.csv"), sourceName: "NPPA fixture" },
    kendras: { text: fx("kendras.csv") },
  });

describe("branded catalogue adapter", () => {
  it("reads the spec's column names", () => {
    const rows = rowsFromBrandCsv(fx("brands_spec.csv"), { sourceName: "x", sourceDate: "2026-01-01" });
    expect(rows[0]).toMatchObject({ name: "Dolo 650 Tablet", manufacturer: "Micro Labs Ltd", composition: "Paracetamol (650mg)", mrp: 30.91, formHint: "tablet" });
    expect(rows[0].sourceName).toBe("FIXTURE brands");
  });
  it("reads the Kaggle A-Z column names and joins the two composition columns", () => {
    const rows = rowsFromBrandCsv(fx("brands_kaggle.csv"), { sourceName: "Kaggle", sourceDate: "2025-06-01" });
    expect(rows).toHaveLength(4);
    expect(rows[3].composition).toBe("Amoxycillin (500mg) + Clavulanic Acid (125mg)");
    expect(rows[1]).toMatchObject({ manufacturer: "Mankind Pharma Ltd", mrp: 86, sourceName: "Kaggle" });
  });
  it("refuses a file without the essential columns", () => {
    expect(() => rowsFromBrandCsv("a,b\n1,2", { sourceName: "x", sourceDate: "y" })).toThrow(/columns/);
  });
});

describe("the normaliser gate", () => {
  const out = run();
  const sku = (name: string) => out.skus.find((s) => s.name === name);
  const quarantined = (name: string) => out.quarantined.find((q) => q.name === name);

  it("groups brands, chains and generics by canonical key", () => {
    const dolo = sku("Dolo 650 Tablet")!;
    expect(sku("Calpol 650 Tablet")!.canonicalKey).toBe(dolo.canonicalKey);
    expect(sku("Pacimol 650 Tablet")!.canonicalKey).toBe(dolo.canonicalKey);
    expect(sku("Paracetamol 650 Tablet")!.canonicalKey).toBe(dolo.canonicalKey); // DavaIndia
    expect(sku("Augmentin 625 Duo Tablet")!.canonicalKey).toBe(sku("Clavam 625 Tablet")!.canonicalKey);
    expect(sku("Thyronorm 50mcg Tablet")!.canonicalKey).toBe(sku("Eltroxin 0.05mg Tablet")!.canonicalKey);
  });
  it("never groups a slow-release brand with plain tablets", () => {
    expect(sku("Paracip 650 Tablet SR")!.canonicalKey).not.toBe(sku("Dolo 650 Tablet")!.canonicalKey);
  });
  it("computes unit prices from the pack", () => {
    expect(sku("Dolo 650 Tablet")).toMatchObject({ unitCount: 15, unitType: "tablet", unitPrice: 2.0607 });
    expect(sku("Clavam 625 Tablet")).toMatchObject({ unitCount: 10, unitPrice: 19.7 });
  });
  it("quarantines rows it can't read with confidence, with reasons", () => {
    expect(quarantined("Crocin Tablet")!.reasons).toContain("MISSING_STRENGTH");
    expect(quarantined("Mystery Syrup")!.reasons.some((r) => r === "MISSING_STRENGTH" || r === "AMBIGUOUS_SALT")).toBe(true);
    expect(quarantined("Weird Pack 650 Tablet")!.reasons).toContain("UNPARSED_PACK");
    expect(quarantined("Oldbrand 650 Tablet")!.reasons).toContain("DISCONTINUED");
    for (const q of out.quarantined) expect(out.skus.some((s) => s.id === q.id)).toBe(false);
  });
  it("keeps the source and date on every SKU", () => {
    expect(sku("Dolo 650 Tablet")).toMatchObject({ source: "brand", sourceName: "FIXTURE brands", sourceDate: "2026-01-01" });
    expect(sku("Paracetamol 650 Tablet")).toMatchObject({ source: "chain", chain: "DavaIndia", sourceDate: "2026-02-01" });
  });
  it("loads ceiling prices only for compositions it can key exactly", () => {
    expect(out.ceilings.map((c) => c.composition)).toEqual(["Paracetamol 650 mg Tablet", "Telmisartan 40 mg Tablet"]);
    expect(out.ceilings[0].canonicalKey).toBe(sku("Dolo 650 Tablet")!.canonicalKey);
    expect(out.summary.ceilings).toEqual({ loaded: 2, dropped: 1 });
  });
  it("loads kendras with a valid PIN, and drops coordinates outside India", () => {
    expect(out.kendras).toHaveLength(2);
    expect(out.kendras[0]).toMatchObject({ pincode: "411001", lat: 18.52 });
    expect(out.kendras[1].lat).toBeUndefined();
    expect(out.summary.kendras).toEqual({ loaded: 2, dropped: 1 });
  });
  it("summarises the run", () => {
    const s = out.summary;
    expect(s.totalRows).toBe(pmbi.length + 12 + 2);
    expect(s.acceptedSkus + s.quarantinedRows + s.duplicateRows).toBe(s.totalRows);
    expect(s.sources.brand).toMatchObject({ rows: 12, quarantined: 4 });
    expect(s.groupsWithAlternatives).toBeGreaterThan(0);
  });
});

import { gateRow } from "../scripts/ingest/gate";
describe("release type from the product name", () => {
  const row = (name: string, composition: string) => ({
    source: "brand" as const, id: name, rowNumber: 2, name, composition, formHint: "tablet" as const,
    unitSize: "strip of 10 tablets", mrp: 20, sourceName: "t", sourceDate: "2026-01-01",
  });
  it("takes SR from the name when the composition doesn't say", () => {
    const r = gateRow(row("Metfo 500 SR Tablet", "Metformin (500mg)"));
    expect(r.ok && r.sku.parsed.release).toBe("sustained");
  });
  it("quarantines a row whose name and composition disagree on release", () => {
    const r = gateRow(row("Diclo 50 SR Tablet", "Diclofenac (50mg) gastro-resistant"));
    expect(!r.ok && r.quarantined.reasons).toContain("AMBIGUOUS_RELEASE");
  });
});
