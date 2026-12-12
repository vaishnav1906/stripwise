// Round 2, Stage 2 regression tests (P1 fixes). Each test names the failure it guards (docs/qa/round2/stage2-plan.md).
import { describe, expect, it } from "vitest";
import { scheduleFor } from "../src/lib/schedules";

const sched = (salt: string, form: Parameters<typeof scheduleFor>[1] = "tablet") => {
  const r = scheduleFor([salt], form);
  return r.kind === "scheduled" ? `${r.schedule}${r.variantOf ? "-review" : ""}` : r.kind;
};

describe("F-07: substances the official Schedule H names, however the list prints them", () => {
  it("misprints in the official text are read as the substance (CDSCO Drugs Rules, 1945)", () => {
    expect(sched("clopidogrel")).toBe("H"); // H 128 "Clopidogre! Bisulphate"
    expect(sched("montelukast")).toBe("H"); // H 336 "Monteiukast Sodium"
    expect(sched("danazol")).toBe("H"); // H 139 "Danazole"
    expect(sched("digoxin")).toBe("H"); // H 152 "Digoxine"
  });
  it("entries naming alternatives with '/' cover each alternative", () => {
    expect(sched("isosorbide mononitrate")).toBe("H"); // H 265 "Isosorbide Dinitrate/Mononitrate"
    expect(sched("isosorbide dinitrate")).toBe("H");
    expect(sched("diclofenac potassium")).toBe("H"); // "Diclofenac Sodium/Potassium/Acid"
  });
  it("a leading locant or stereo prefix is not part of the name", () => {
    expect(sched("fluorouracil", "injection")).toBe("H"); // "5-Fluorouracil"
    expect(sched("penicillamine")).toBe("H"); // "D-Penicillamine"
  });
  it("another salt of a listed substance is prescription-only, marked for review, never settled", () => {
    expect(sched("metoprolol succinate")).toBe("H-review");
    expect(sched("mycophenolate sodium")).toBe("H-review");
  });
  it("a different drug with a similar name is never given the listed drug's schedule", () => {
    expect(sched("progesterone")).toBe("unlisted"); // only medroxyprogesterone acetate is named
    expect(sched("loratadine")).toBe("unlisted"); // only desloratadine is named
    expect(sched("phenytoin")).toBe("unlisted"); // only fosphenytoin is named
  });
});

import { findRelease, parseMedicine } from "../src/lib/normalise";
import { gateRow } from "../scripts/ingest/gate";
import type { SourceRow } from "../scripts/ingest/types";
const row = (name: string, composition: string, unitSize: string): SourceRow => ({
  source: "brand", id: `t-${name}`, rowNumber: 1, name, composition, unitSize, mrp: 50, sourceName: "test", sourceDate: "2026-12-13",
});

describe("F-09: release type", () => {
  it("'DR' next to the dosage form is delayed release; at the start of a brand it is a name", () => {
    expect(findRelease("Mesacol Tablet DR")).toBe("delayed");
    expect(findRelease("strip of 10 tablet dr")).toBe("delayed");
    expect(findRelease("Zylin D 50/20 Capsule DR")).toBe("delayed");
    expect(findRelease("DR Cvdol 12.5mg Tablet")).toBe("immediate");
    expect(findRelease("Dr. Reddy Paracetamol 500 mg Tablet")).toBe("immediate");
  });
  it("misspelt release words are still read", () => {
    expect(findRelease("Metformin 500 mg sustained relase")).toBe("sustained");
    expect(findRelease("Gliclazide 60 mg sustain release")).toBe("sustained");
  });
  it("a medicine sold only as delayed release is delayed even when the listing doesn't say", () => {
    expect(parseMedicine("Duloxetine 20 mg", "capsule").release).toBe("delayed");
  });
  it("a medicine with several modified-release forms is held back when the listing doesn't say which", () => {
    const r = gateRow(row("Divalproex 500 Tablet", "Divalproex (500mg)", "strip of 10 tablets"));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.quarantined.reasons).toContain("AMBIGUOUS_RELEASE");
    const e = gateRow(row("Valparin 500 Tablet ER", "Divalproex (500mg)", "strip of 10 tablet er"));
    expect(e.ok && e.sku.parsed.release).toBe("sustained");
  });
});

import { compareGroup } from "../src/lib/compare";
import type { Product, ProductGroup } from "../src/lib/shardTypes";
import { buildShards } from "../scripts/ingest/shards";

const prod = (id: string, mrp: number, unitCount = 10, source: Product["source"] = "brand"): Product => ({ id, source, name: id, manufacturer: "x", unitSize: `strip of ${unitCount} tablets`, unitCount, unitType: "tablet", mrp, unitPrice: Math.round((mrp / unitCount) * 10000) / 10000 });
const grp = (products: Product[]): ProductGroup => ({ key: "k", descriptor: "x=1 mg | tablet | immediate", form: "tablet", release: "immediate", nti: false, products });

describe("F-10: implausible prices and pack misreads", () => {
  it("a price under a tenth of the group median is shown but never wins the best-saving badge", () => {
    const c = compareGroup(grp([prod("REF", 200), prod("A", 150), prod("B", 120), prod("C", 100), prod("CHEAP", 1.25)]), "REF");
    const cheap = c.tier2.find((a) => a.product.id === "CHEAP")!;
    expect(cheap.unusuallyCheap).toBe(true);
    expect(cheap.savingPerUnit).toBeGreaterThan(0);
    expect(c.bestSavingId).toBe("C");
  });
  it("a solvent sold on its own is held back; a powder-and-solvent kit is not", () => {
    const s = gateRow({ ...row("DOCETERE 120MG SOLVENT FOR INJECTION", "Docetaxel (120mg)", "vial of 1 Solvent for Injection"), formHint: "injection" });
    expect(s.ok).toBe(false);
    if (!s.ok) expect(s.quarantined.reasons).toContain("SOLVENT_ONLY");
    expect(/SOLVENT_ONLY/.test(JSON.stringify(gateRow({ ...row("Romiplostim Powder and Solvent for solution for Injection 250mcg", "Romiplostim (250mcg)", "1 vial"), formHint: "injection" })))).toBe(false);
  });
  it("a pack count equal to the strength is a misread, not 250 vials", () => {
    const r = gateRow({ ...row("Merocare 250mg Injection", "Meropenem (250mg)", "vial of 250 injections"), formHint: "injection" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.quarantined.reasons).toContain("UNPARSED_PACK");
  });
});

describe("F-22: percentages come from the exact difference, not the rounded one", () => {
  it("a ₹0.004 saving per unit on ₹0.03 is 13%, not the 0% the difference rounded to ₹0.00 used to give", () => {
    const c = compareGroup(grp([prod("REF", 0.3, 10), prod("ALT", 0.26, 10)]), "REF");
    expect(c.tier2[0].savingPercent).toBe(13);
  });
});

describe("F-24: duplicates and missing prices", () => {
  it("no-price products never get a saving, a badge or a monthly figure", () => {
    const c = compareGroup(grp([prod("REF", 100), { ...prod("NOPRICE", 0), unitPrice: null }]), "REF", { perDay: 2 });
    const a = c.tier2[0];
    expect(a.comparable).toBe(false);
    expect(a.savingPerUnit).toBeNull();
    expect(a.savingPerMonth).toBeNull();
    expect(c.bestSavingId).toBeNull();
  });
  it("exact duplicate rows are listed once", () => {
    const sku = (id: string) => ({ id, source: "brand" as const, name: "Same 10mg Tablet", parsed: { components: [{ salt: "x", strength: { value: 10, unit: "mg" } }], form: "tablet" as const, release: "immediate" as const }, canonicalKey: "abcdefghijk00", unitSize: "strip of 10 tablets", unitCount: 10, unitType: "tablet" as const, mrp: 50, unitPrice: 5, sourceName: "t", sourceDate: "2026-12-13" });
    const out = buildShards([sku("a"), sku("b")], [], { pmbi: { name: "p", asOf: "2026-12" }, brands: null });
    const items = Object.values(JSON.parse([...out.shards.values()][0]).g)[0] as unknown[];
    expect((items[4] as unknown[]).length).toBe(1);
  });
});

import { isNearMiss, isWholeWordMatch, productQuery } from "../src/lib/searchIntent";
import { createSearch } from "../src/lib/search";
import { data } from "../src/lib/data";

describe("F-11/F-12/F-13: a query never matches medicines by strength alone, or by a look-alike name", () => {
  it("Devanagari stripped to a number, or a number or strength alone, names no medicine", () => {
    for (const q of ["पैन 40", "मेटफॉर्मिन 500", "40", "500", "10 mg", "२०", "goli"]) expect(productQuery(q).kind).toBe("none");
  });
  it("condition questions in Hinglish are about the condition, not products with that word", () => {
    expect(productQuery("sugar ki dawa")).toEqual({ kind: "none", reason: "condition-only" });
    expect(productQuery("bp ki goli")).toEqual({ kind: "none", reason: "condition-only" });
    expect(productQuery("dolo ki goli")).toEqual({ kind: "name", text: "dolo" });
  });
  it("abbreviations search their ingredient, never brands that start with the same letters (ORS is not Orsacot)", () => {
    expect(productQuery("ORS")).toEqual({ kind: "alias", text: "oral rehydration salts" });
    expect(productQuery("HCQ")).toEqual({ kind: "alias", text: "hydroxychloroquine" });
    const hits = createSearch(data.catalog).search("oral rehydration salts");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((m) => m.parsed.components.some((c) => c.salt.includes("oral rehydration")))).toBe(true);
  });
  it("only whole-word name matches are answers; look-alikes go to 'Did you mean'", () => {
    expect(isWholeWordMatch("Dolo 650 Tablet", "dolo 650")).toBe(true);
    expect(isWholeWordMatch("Dolo 650 Tablet", "dolo 65")).toBe(true);
    expect(isWholeWordMatch("Pan 40 Tablet", "pan40")).toBe(true);
    expect(isWholeWordMatch("Relidep 10mg Tablet", "relide")).toBe(false);
    expect(isWholeWordMatch("Orsacot 6mg Tablet", "ors")).toBe(false);
    expect(isNearMiss("Relidep 10mg Tablet", "relide")).toBe(true);
    expect(isNearMiss("Telma 40 Tablet", "tlma")).toBe(true);
    expect(isNearMiss("Telma 40 Tablet", "telma")).toBe(false);
  });
});

import { readFileSync } from "node:fs";
describe("F-14: the Check and My medicines pages are fully translatable", () => {
  it("no English sentence is written directly into their markup", () => {
    for (const f of ["src/pages/Check.tsx", "src/pages/MyList.tsx", "src/pages/Search.tsx"]) {
      const src = readFileSync(f, "utf8");
      // text between tags, three or more words, at least one lowercase English word of 3+ letters
      const literal = [...src.matchAll(/>\s*([A-Z][a-z]+(?:[ ,'’][A-Za-z’']+){2,}[^<{}]*)</g)].map((m) => m[1].trim());
      expect(literal, f).toEqual([]);
    }
  });
});

import { onlyProductWithPackAndPrice } from "../src/lib/stripText";
describe("F-21: a brand is offered from the strip's pack and price only when exactly one product fits", () => {
  const ps = [prod("Dolo 650 Tablet", 34.27, 15), prod("Calpol 650 Tablet", 34.27, 10), prod("Pacimol 650", 20, 15), prod("JA", 34.27, 15, "pmbi")];
  it("a unique brand with that pack and price is offered (the person still confirms)", () => {
    expect(onlyProductWithPackAndPrice(ps, 15, 34.27)?.id).toBe("Dolo 650 Tablet");
  });
  it("a different printed price (e.g. a newer MRP), or two candidates, offer nothing", () => {
    expect(onlyProductWithPackAndPrice(ps, 15, 33.6)).toBeNull();
    expect(onlyProductWithPackAndPrice([...ps, prod("Other 650", 34.27, 15)], 15, 34.27)).toBeNull();
  });
});

describe("F-13: a form or unit word never decides a search result", () => {
  it("a misspelt brand plus a form word finds no generic just because it is a capsule or a syrup", () => {
    const s = createSearch(data.catalog);
    expect(s.search("Staace Capsule")).toEqual([]);
    expect(s.search("Cpon Syrup")).toEqual([]);
    expect(s.search("Guconorm-G 1")).toEqual([]);
  });
  it("a misspelt generic name is still forgiven", () => {
    expect(s2("paracetamoll 500").length).toBeGreaterThan(0);
  });
});
const s2 = (q: string) => createSearch(data.catalog).search(q);
