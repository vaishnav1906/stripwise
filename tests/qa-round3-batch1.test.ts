// QA round 3, batch 1 (23 Dec 2026): honest savings headline, a typed strength bound to its ingredient, and the
// Jan Aushadhi Kendra directory without operators' names. Real data where it matters.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { tidyText } from "../scripts/ingest/kendraShards";
import { compareGroup, UNUSUALLY_CHEAP } from "../src/lib/compare";
import { data } from "../src/lib/data";
import { createShardReader } from "../src/lib/shards";
import type { Product, ProductGroup } from "../src/lib/shardTypes";

const reader = createShardReader(async (p) => JSON.parse(readFileSync(p, "utf8")), "public/data");
const prod = (id: string, perUnit: number, source: Product["source"] = "brand"): Product => ({ id, source, name: id, manufacturer: "x", unitSize: "strip of 10 tablets", unitCount: 10, unitType: "tablet", mrp: perUnit * 10, unitPrice: perUnit });
const grp = (products: Product[]): ProductGroup => ({ key: "k", descriptor: "x=1 mg | tablet | immediate", form: "tablet", release: "immediate", nti: false, products });

describe("H3: the savings headline does not rest on an implausible brand price", () => {
  it("a brand under a quarter of the other brands' median is flagged and never the headline", () => {
    expect(UNUSUALLY_CHEAP).toBe(0.25);
    const c = compareGroup(grp([prod("REF", 2.3), prod("A", 1.9), prod("B", 2.0), prod("C", 1.7), prod("ODD", 0.33)]), "REF");
    expect(c.tier2.find((a) => a.product.id === "ODD")!.unusuallyCheap).toBe(true);
    expect(c.bestSavingId).toBe("C");
  });
  it("an official Jan Aushadhi price is never called unusually low, however cheap", () => {
    const c = compareGroup(grp([prod("REF", 3), prod("A", 2.9), prod("B", 3.3), prod("JA", 0.3, "pmbi")]), "REF");
    expect(c.tier3.janAushadhi[0].unusuallyCheap).toBeUndefined();
  });
  it("Dolo 650 (real data): the headline is no longer Alice 650mg at Rs 0.33", async () => {
    const found = await reader.product("br-4oid1e", "vd");
    const c = compareGroup(found!.group, "br-4oid1e");
    const all = [...c.tier2, ...c.tier3.janAushadhi, ...c.tier3.chains];
    expect(all.find((a) => a.product.name === "Alice 650mg Tablet")?.unusuallyCheap).toBe(true);
    const best = all.find((a) => a.product.id === c.bestSavingId)!;
    expect(best.product.name).not.toBe("Alice 650mg Tablet");
    expect(best.savingPercent!).toBeLessThan(86);
  });
});

describe("H2: a strength typed after an ingredient belongs to that ingredient", () => {
  const names = (q: string) => data.search.search(q).map((m) => m.name);
  it("atorvastatin 10 is never atorvastatin 20 + ezetimibe 10, and the plain tablet comes first", () => {
    const r = names("atorvastatin 10");
    expect(r[0]).toBe("Atorvastatin Tablets IP 10mg");
    expect(r.some((n) => /atorvastatin 20/i.test(n))).toBe(false);
  });
  it("paracetamol 650: the plain tablet before the caffeine combination", () => {
    expect(names("paracetamol 650")[0]).toBe("Paracetamol Tablets IP 650 mg");
  });
  it("amoxicillin 625 finds amoxicillin + clavulanate 500 + 125 (the combination's total)", () => {
    expect(names("amoxicillin 625")).toContain("Amoxycillin 500mg and Potassium Clavulanate 125mg Tablets IP");
  });
  it("an ingredient named exactly beats one a typo away: amoxycillin 500 is never ampicillin", () => {
    expect(names("amoxycillin 500 mg").some((n) => /ampicillin/i.test(n))).toBe(false);
  });
  it("a typo in the ingredient still finds it", () => {
    expect(names("paracetmol 650")[0]).toBe("Paracetamol Tablets IP 650 mg");
  });
});

describe("H4: Kendra directory", () => {
  it("no shipped Kendra file carries an operator's name (rows have seven fields)", () => {
    for (const f of readdirSync("public/data/kendras")) {
      const rows = JSON.parse(readFileSync(`public/data/kendras/${f}`, "utf8")).k as unknown[][];
      for (const r of rows) expect(r.length, f).toBe(7);
    }
  });
  it("tidies stray quotes, ampersands, spaces and commas", () => {
    expect(tidyText('Kulkarni , Desai\\"')).toBe("Kulkarni, Desai");
    expect(tidyText("Cama& Albless Hospital,  Rear gate ,, Mumbai")).toBe("Cama & Albless Hospital, Rear gate, Mumbai");
    expect(tidyText('Plot 12 "A" Wing')).toBe('Plot 12 "A" Wing');
  });
  it("no shipped address has an unbalanced quote", () => {
    for (const f of readdirSync("public/data/kendras")) {
      for (const r of JSON.parse(readFileSync(`public/data/kendras/${f}`, "utf8")).k as string[][]) {
        expect(((r[2] ?? "").match(/"/g) ?? []).length % 2, `${f} ${r[0]}`).toBe(0);
      }
    }
  });
});
