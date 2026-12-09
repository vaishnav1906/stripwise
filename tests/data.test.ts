import { describe, expect, it } from "vitest";
import { parseCsv } from "../scripts/csv";
import { rowsFromCsv, rowsFromJson, toDataFile } from "../scripts/build-data";
import { groupCounts } from "../src/lib/catalog";
import { flagsFor } from "../src/lib/flags";
import { parseMedicine } from "../src/lib/normalise";
import { byName, sampleCatalog, sampleData } from "./helpers";

describe("reading the official list", () => {
  it("reads quoted fields, commas inside quotes, BOMs and Windows line endings", () => {
    expect(parseCsv('﻿a,b\r\n"x, y","say ""hi"""\r\n1,2')).toEqual([["a", "b"], ["x, y", 'say "hi"'], ["1", "2"]]);
  });

  it("finds the columns by name, whatever their order", () => {
    const rows = rowsFromCsv("Group Name,MRP(in RS.),Generic Name,Drug Code,Unit Size\nCNS,22.69,Pregabalin Capsules IP 75 mg,3,10's\n");
    expect(rows).toEqual([{ drugCode: 3, name: "Pregabalin Capsules IP 75 mg", unitSize: "10's", mrp: 22.69, group: "CNS" }]);
  });

  it("explains a CSV with the wrong columns instead of building nonsense", () => {
    expect(() => rowsFromCsv("a,b,c\n1,2,3")).toThrow(/expected columns/);
  });

  it("reads the portal's JSON too", () => {
    const { rows } = rowsFromJson(
      JSON.stringify({ fetchedAt: "2026-12-09T10:00:00Z", items: [{ drugCode: 1, genericName: "A Tablets", unitSize: "10's", mrp: 5, groupName: "G" }] }),
    );
    expect(rows[0]).toMatchObject({ drugCode: 1, name: "A Tablets", mrp: 5, group: "G" });
  });

  it("drops blank rows and repeated drug codes, and keeps prices non-negative", () => {
    const data = toDataFile(
      [
        { drugCode: 1, name: "A", unitSize: "10's", mrp: 5, group: "G" },
        { drugCode: 1, name: "A again", unitSize: "10's", mrp: 6, group: "G" },
        { drugCode: 2, name: "", unitSize: "10's", mrp: 5, group: "G" },
        { drugCode: 3, name: "B", unitSize: "10's", mrp: -4, group: "H" },
      ],
      "2026-12-09",
      false,
    );
    expect(data.rows).toEqual([
      [1, "A", "10's", 5, 0],
      [3, "B", "10's", 0, 1],
    ]);
    expect(data.groups).toEqual(["G", "H"]);
  });
});

describe("the catalogue", () => {
  it("parses every sample medicine into ingredients and a pack size", () => {
    expect(sampleCatalog).toHaveLength(sampleData.meta.count);
    for (const m of sampleCatalog) {
      expect(m.parsed.components.length, m.name).toBeGreaterThan(0);
      expect(m.parsed.components.every((c) => c.salt.length > 1), m.name).toBe(true);
      expect(m.packQty, m.name).toBeGreaterThan(0);
    }
  });

  it("works out the price per tablet and has none when the price is missing", () => {
    expect(byName("Paracetamol Tablets IP 500").perUnit).toBeCloseTo(0.6);
    expect(byName("Salbutamol").perUnit).toBeNull();
  });

  it("summarises coverage by group", () => {
    const rows = groupCounts(sampleCatalog);
    expect(rows.reduce((a, r) => a + r.total, 0)).toBe(sampleCatalog.length);
    expect(rows.find((r) => r.group === "Cardiovascular")?.total).toBeGreaterThan(2);
    expect(rows.every((r) => r.priced <= r.total)).toBe(true);
  });
});

describe("caution flags", () => {
  const kinds = (name: string) => byName(name).flags.map((f) => f.kind);
  it("flags narrow-therapeutic-index medicines", () => {
    expect(kinds("Levothyroxine")).toContain("nti");
    expect(kinds("Warfarin")).toContain("nti");
    expect(kinds("Paracetamol Tablets IP 500")).not.toContain("nti");
  });
  it("flags slow-release, gastro-resistant, injections, combinations and missing prices", () => {
    expect(kinds("Metformin Hydrochloride Prolonged")).toContain("sustained");
    expect(kinds("Pantoprazole Gastro-resistant Tablets IP 40")).toContain("delayed");
    expect(kinds("Ceftriaxone")).toContain("injection");
    expect(kinds("Aceclofenac 100mg and Paracetamol")).toContain("combination");
    expect(kinds("Salbutamol")).toContain("no-price");
  });
  it("gives a plain medicine no flags", () => {
    expect(flagsFor(parseMedicine("Paracetamol Tablets IP 500 mg"), 6)).toEqual([]);
  });
});
