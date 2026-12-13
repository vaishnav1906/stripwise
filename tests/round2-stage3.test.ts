// Round 2, Stage 3 regression tests. Each test names the failure it guards (docs/qa/round2/stage3-plan.md).
import { describe, expect, it } from "vitest";
import { buildShards } from "../scripts/ingest/shards";
import type { Sku } from "../scripts/ingest/types";

const sku = (id: string, name: string, salt: string, maker: string): Sku => ({
  id, source: "brand", name, manufacturer: maker, parsed: { components: [{ salt, strength: { value: 150, unit: "mg" } }], form: "tablet", release: "immediate" },
  canonicalKey: `key${salt}0000000000`.slice(0, 13), unitSize: "strip of 10 tablets", unitCount: 10, unitType: "tablet", mrp: 20, unitPrice: 2, sourceName: "t", sourceDate: "2026-12-13",
});

describe("S3-1: one brand name used for different medicines", () => {
  it("different makers: both stay, and the search index carries each maker so search can warn", () => {
    const out = buildShards([sku("a", "Rin 150mg Tablet", "ranitidine", "Maker A"), sku("b", "Rin 150mg Tablet", "roxithromycin", "Maker B"), sku("c", "Dolo 650 Tablet", "paracetamol", "Micro")], [], { pmbi: { name: "p", asOf: "2026-12" }, brands: null });
    const names = [...out.names.values()].flatMap((t) => (JSON.parse(t).n ?? []) as unknown[][]);
    const rin = names.filter((e) => e[0] === "Rin 150mg Tablet");
    expect(rin).toHaveLength(2);
    expect(rin.map((e) => e[6]).sort()).toEqual(["Maker A", "Maker B"]);
    expect(names.find((e) => e[0] === "Dolo 650 Tablet")?.[6]).toBeUndefined();
  });
});

import { readFileSync } from "node:fs";
import { rowsFromCsv } from "../scripts/build-data";
import { runPipeline } from "../scripts/ingest/pipeline";
describe("S3-1: one maker, one name, two different compositions", () => {
  it("every such row is held back until verified (NAME_COMPOSITION_CONFLICT); other makers' rows are untouched", () => {
    const header = readFileSync("data/fixtures/brands_spec.csv", "utf8").split(/\r?\n/)[0];
    const cols = header.split(",");
    const line = (v: Record<string, string>) => cols.map((c) => v[c] ?? "").join(",");
    const text = [header,
      line({ brand_name: "Zextra 600mg Tablet", manufacturer: "Same Co", salt_composition: "Amtolmetin Guacil (600mg)", pack_size_raw: "strip of 10 tablets", mrp_inr: "120", is_discontinued: "FALSE" }),
      line({ brand_name: "Zextra 600mg Tablet", manufacturer: "Same Co", salt_composition: "Tolmetin (600mg)", pack_size_raw: "strip of 15 tablets", mrp_inr: "110", is_discontinued: "FALSE" }),
      line({ brand_name: "Rin 150mg Tablet", manufacturer: "Maker A", salt_composition: "Ranitidine (150mg)", pack_size_raw: "strip of 10 tablets", mrp_inr: "20", is_discontinued: "FALSE" }),
      line({ brand_name: "Rin 150mg Tablet", manufacturer: "Maker B", salt_composition: "Roxithromycin (150mg)", pack_size_raw: "strip of 10 tablets", mrp_inr: "60", is_discontinued: "FALSE" }),
    ].join("\n");
    const out = runPipeline({ pmbi: { rows: rowsFromCsv(readFileSync("data/fixtures/sample.csv", "utf8")), asOf: "2026-12-09", sourceName: "PMBI fixture" }, brands: { text, sourceName: "brands", sourceDate: "2026-01-01" } });
    const held = out.quarantined.filter((q) => q.reasons.includes("NAME_COMPOSITION_CONFLICT")).map((q) => q.name);
    expect(held).toEqual(["Zextra 600mg Tablet", "Zextra 600mg Tablet"]);
    expect(out.skus.filter((s) => s.name === "Rin 150mg Tablet")).toHaveLength(2);
    const sm = out.summary;
    expect(sm.acceptedSkus + sm.quarantinedRows + sm.duplicateRows).toBe(sm.totalRows);
  });
});

import { createShardReader } from "../src/lib/shards";
import { nameFile } from "../src/lib/shardTypes";
describe("S3-2: typo search reads one small index and only the files it needs", () => {
  const brands = ["Relidep 10mg Tablet", "Minoz 50 Tablet", "Dozep 75mg Tablet", "Steno Cream", "Telma 40 Tablet", "Telmikind 40 Tablet"].map((n, i) => sku(`s${i}`, n, `salt${i}`, `M${i}`));
  const out = buildShards(brands, [], { pmbi: { name: "p", asOf: "2026-12" }, brands: null });
  const files = new Map([...out.names].map(([k, v]) => [`/data/names/${nameFile(k)}`, JSON.parse(v)]));
  const make = () => {
    const fetched: string[] = [];
    const r = createShardReader(async (p) => { fetched.push(p); if (!files.has(p)) throw new Error("404"); return files.get(p); });
    return { r, fetched };
  };
  it("finds one-letter slips, including in the second letter and swapped letters", async () => {
    const { r, fetched } = make();
    expect((await r.nearNames("relide")).map((h) => h.name)).toEqual(["Relidep 10mg Tablet"]);
    expect(fetched.length).toBeLessThanOrEqual(3); // the 'r' index + the file holding "relidep"
    expect((await make().r.nearNames("mnoz 50")).map((h) => h.name)).toEqual(["Minoz 50 Tablet"]);
    expect((await make().r.nearNames("dzoep")).map((h) => h.name)).toEqual(["Dozep 75mg Tablet"]);
  });
  it("a nonsense word fetches only the index and returns nothing", async () => {
    const { r, fetched } = make();
    expect(await r.nearNames("xqzv")).toEqual([]);
    expect(fetched.every((p) => p.includes("typo-"))).toBe(true);
  });
});
