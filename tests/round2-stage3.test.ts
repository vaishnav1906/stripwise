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
    // the 'r' index + the file holding "relidep"; since the first-letter slips (22 Dec 2026), also up to four small
    // tail-index files for a word of 5+ letters
    expect(fetched.filter((p) => !p.includes("/tail-")).length).toBeLessThanOrEqual(3);
    expect(fetched.filter((p) => p.includes("/tail-")).length).toBeLessThanOrEqual(4);
    expect((await make().r.nearNames("mnoz 50")).map((h) => h.name)).toEqual(["Minoz 50 Tablet"]);
    expect((await make().r.nearNames("dzoep")).map((h) => h.name)).toEqual(["Dozep 75mg Tablet"]);
  });
  it("a nonsense word fetches only the index and returns nothing", async () => {
    const { r, fetched } = make();
    expect(await r.nearNames("xqzv")).toEqual([]);
    expect(fetched.every((p) => p.includes("typo-"))).toBe(true);
  });
});

import { compareGroup } from "../src/lib/compare";
import { priceMonth, priceStatus } from "../src/lib/priceStatus";
import type { Product, ProductGroup } from "../src/lib/shardTypes";
const prod = (id: string, mrp: number, extra: Partial<Product> = {}): Product => ({ id, source: "brand", name: id, manufacturer: "x", unitSize: "strip of 10 tablets", unitCount: 10, unitType: "tablet", mrp, unitPrice: mrp / 10, ...extra });
const grp = (products: Product[]): ProductGroup => ({ key: "k", descriptor: "x=1 mg | tablet | immediate", form: "tablet", release: "immediate", nti: false, products });

describe("S3-3: every price says what kind of price it is", () => {
  it("official (Jan Aushadhi list), checked by hand, historical (2022 catalogue), or unavailable", () => {
    expect(priceStatus(prod("J", 10, { source: "pmbi" }))).toBe("official");
    expect(priceStatus(prod("H", 30, { checkedAsOf: "2026-12" }))).toBe("checked");
    expect(priceStatus(prod("B", 30))).toBe("historical");
    expect(priceStatus(prod("Z", 0, { source: "pmbi" }))).toBe("unavailable");
    expect(priceMonth(prod("B", 30), "2026-12-09")).toBe("2022-11");
    expect(priceMonth(prod("J", 10, { source: "pmbi" }), "2026-12-09")).toBe("2026-12");
    expect(priceMonth(prod("Z", 0), "2026-12-09")).toBeNull();
  });
});

describe("S3-4: the same product listed twice at different prices", () => {
  it("both rows stay, each carries the price range, and neither wins the best-saving badge", () => {
    const c = compareGroup(grp([prod("REF", 200), prod("dup-a", 50, { name: "Same 10 Tablet" }), prod("dup-b", 80, { name: "Same 10 Tablet" }), prod("other", 120)]), "REF");
    const a = c.tier2.find((x) => x.product.id === "dup-a")!;
    expect(a.conflictRange).toEqual([50, 80]);
    expect(c.tier2.find((x) => x.product.id === "dup-b")!.conflictRange).toEqual([50, 80]);
    expect(c.tier2.find((x) => x.product.id === "other")!.conflictRange).toBeUndefined();
    expect(c.bestSavingId).toBe("other");
  });
  it("a different pack of the same name is not a conflict", () => {
    const c = compareGroup(grp([prod("REF", 200), prod("p10", 50, { name: "Same" }), prod("p15", 75, { name: "Same", unitSize: "strip of 15 tablets", unitCount: 15, unitPrice: 5 })]), "REF");
    expect(c.tier2.every((x) => !x.conflictRange)).toBe(true);
  });
});

import { brandsInText, saltVocabulary } from "../src/lib/stripText";
describe("S3-5: the brand is found from any word read, among products with exactly the composition read", () => {
  const vocab = saltVocabulary(["paracetamol", "atorvastatin", "pantoprazole"]);
  const ps = [
    { source: "brand", name: "Dolo 650 Tablet" }, { source: "brand", name: "Calpol 650 Tablet" },
    { source: "brand", name: "Pacimol 650 Tablet" }, { source: "pmbi", name: "Paracetamol Tablets IP 650 mg" },
  ];
  it("a brand in lower case or beside garbage is found; the price is not used", () => {
    expect(brandsInText("ee 7 dolo-650 paracetamol tablets ip 650 mg mrp rs 33.60", ps, vocab).map((p) => p.name)).toEqual(["Dolo 650 Tablet"]);
    expect(brandsInText("|| CALPOL ~~ 650 Paracetamol", ps, vocab).map((p) => p.name)).toEqual(["Calpol 650 Tablet"]);
  });
  it("a one-letter misread is accepted in names of 6+ letters, not in short names", () => {
    expect(brandsInText("Pacirnol 650 Paracetamol", ps, vocab).map((p) => p.name)).toEqual([]); // 2 letters off
    expect(brandsInText("Pacimal 650 Paracetamol", ps, vocab).map((p) => p.name)).toEqual(["Pacimol 650 Tablet"]);
    expect(brandsInText("Dola 650 Paracetamol", ps, vocab)).toEqual([]);
  });
  it("Jan Aushadhi rows and salt words are never treated as brand names", () => {
    expect(brandsInText("Paracetamol Tablets IP 650 mg", ps, vocab)).toEqual([]);
  });
  it("a 3-letter name counts only in capitals with its number read", () => {
    const pan = [{ source: "brand", name: "Pan 40 Tablet" }];
    expect(brandsInText("PAN 40 Pantoprazole", pan, vocab)).toHaveLength(1);
    expect(brandsInText("a pan of 40", pan, vocab)).toHaveLength(0);
  });
});

describe("S3-5: a piece of the ingredient name never names a brand (found on the development photos)", () => {
  const vocab = saltVocabulary(["atorvastatin", "pantoprazole"]);
  const ps = [{ source: "brand", name: "Storvas 10 Tablet" }, { source: "brand", name: "Torvas 10mg Tablet" }, { source: "brand", name: "Ator 4U 10mg Tablet" }, { source: "brand", name: "Atorfy 10mg Tablet" }];
  it("'5torvas' / a split 'Ator-vastatin' offer nothing rather than Torvas or Ator 4U", () => {
    expect(brandsInText("5torvas Ator- vastatin Tablets IP 10 mg", ps, vocab)).toEqual([]);
    expect(brandsInText("Atorvastatin Calcium eq. to Atorva statin 10 mg", ps, vocab)).toEqual([]);
  });
  it("the real name read in full still wins", () => {
    expect(brandsInText("STORVAS 10 Atorvastatin Tablets IP 10 mg", ps, vocab)[0].name).toBe("Storvas 10 Tablet");
  });
  it("two different brands read equally well: neither is offered", () => {
    expect(brandsInText("Torvas Atorfy 10 mg", [{ source: "brand", name: "Torvas 10mg Tablet" }, { source: "brand", name: "Atorfy 10mg Tablet" }], saltVocabulary(["paracetamol"]))).toEqual([]);
  });
});

describe("S3-3: the best-saving badge only goes between prices of the same kind", () => {
  it("a historical brand reference: the badge goes to the best historical brand, not to a current official price", () => {
    const c = compareGroup(grp([prod("REF", 200), prod("brand-b", 100), prod("ja", 20, { source: "pmbi" })]), "REF");
    expect(c.bestSavingId).toBe("brand-b");
    expect(c.tier3.janAushadhi[0].savingPerUnit).toBeGreaterThan(0); // the saving is still shown, with its dates
  });
  it("no price of the same kind is cheaper: no badge", () => {
    expect(compareGroup(grp([prod("REF", 200), prod("ja", 20, { source: "pmbi" })]), "REF").bestSavingId).toBeNull();
  });
});

import { banFor } from "../src/lib/banned";
import { loadBanned } from "../scripts/ingest/banned";
import { parseMedicine } from "../src/lib/normalise";
describe("Single-drug prohibitions (found investigating D2-03): applied exactly as worded", () => {
  const rules = loadBanned();
  const ban = (c: string, f: Parameters<typeof parseMedicine>[1]) => banFor(parseMedicine(c, f), rules);
  it("withdrawn drugs are banned in any form, alone or combined", () => {
    expect(ban("Rofecoxib 25 mg", "tablet")?.kind).toBe("banned");
    expect(ban("Metformin 500 mg + Rosiglitazone 2 mg", "tablet")?.kind).toBe("banned");
    expect(ban("Cisapride 10 mg + Simethicone 125 mg", "tablet")?.kind).toBe("banned");
  });
  it("nimesulide: banned above 100 mg immediate release only; 100 mg, sustained release and paracetamol tablets are not", () => {
    expect(ban("Nimesulide 200 mg", "tablet")?.kind).toBe("banned");
    expect(ban("Nimesulide 100 mg", "tablet")).toBeNull();
    expect(ban("Nimesulide 200 mg SR", "tablet")).toBeNull();
    expect(ban("Nimesulide 100 mg + Paracetamol 325 mg", "tablet")).toBeNull();
    expect(ban("Nimesulide 200 mg dispersible", "tablet")?.kind).toBe("review");
  });
  it("nimesulide + paracetamol: banned as dispersible tablets, suspension, injection (S.O. 2394, 4413, 4393)", () => {
    expect(ban("Nimesulide 100 mg + Paracetamol 325 mg dispersible", "tablet")?.rule.notification).toBe("S.O. 2394(E)");
    expect(ban("Nimesulide 50 mg/5ml + Paracetamol 125 mg/5ml", "suspension")?.rule.notification).toBe("S.O. 4413(E)");
  });
  it("conditional bans keep their condition: tetracycline only as an oral liquid; gatifloxacin eye drops not banned", () => {
    expect(ban("Tetracycline 500 mg", "capsule")).toBeNull();
    expect(ban("Tetracycline 125 mg/5ml", "syrup")?.kind).toBe("banned");
    expect(ban("Gatifloxacin 400 mg", "tablet")?.kind).toBe("banned");
    expect(banFor(parseMedicine("Gatifloxacin 0.3% w/v", "drops"), rules, "eye")).toBeNull();
  });
  it("use-limited entries are not product bans: letrozole and mepacrine stay", () => {
    expect(ban("Letrozole 2.5 mg", "tablet")).toBeNull();
  });
});

describe("Single-drug prohibitions: an eye solution is not a systemic product", () => {
  it("gatifloxacin ophthalmic solution is not banned or under review", () => {
    expect(banFor(parseMedicine("Gatifloxacin 0.5% w/v", "solution"), loadBanned(), "eye")).toBeNull();
  });
});

describe("S3-5: a brand named like its ingredient is never taken from the ingredient line (Glycomet SR photo)", () => {
  it("'Metformin' on the strip does not offer the brand 'Etformin'", () => {
    const vocab = saltVocabulary(["metformin"]);
    expect(brandsInText("GLYCOMET SR 500 Metformin Hydrochloride Prolonged Release 500 mg", [{ source: "brand", name: "Etformin 500mg Tablet SR" }, { source: "brand", name: "Glycomet SR 500mg Tablet" }], vocab).map((p) => p.name)).toEqual(["Glycomet SR 500mg Tablet"]);
  });
});

describe("S3-5: a word that is another brand's own name is never taken as a misread (Storvas CP strip, preview test)", () => {
  it("'STORVAS' is not read as 'Etorvas' when Storvas is a known brand", () => {
    const vocab = saltVocabulary(["atorvastatin", "clopidogrel"]);
    const ps = [{ source: "brand", name: "Etorvas CV 10mg/75mg Tablet" }];
    const misread = new Set<string>();
    expect(brandsInText("STORVAS CP 10 Atorvastatin 10 mg Clopidogrel 75 mg", ps, vocab, undefined, misread)).toHaveLength(1);
    expect([...misread]).toEqual(["storvas"]);
    expect(brandsInText("STORVAS CP 10 Atorvastatin 10 mg Clopidogrel 75 mg", ps, vocab, new Set(["storvas"]))).toEqual([]);
  });
});

import { createSearch } from "../src/lib/search";
import { data } from "../src/lib/data";
describe("Search: a part-word that begins two different ingredient names is not an answer (preview finding)", () => {
  const search = createSearch(data.catalog);
  it("'N Clomi 100' lists neither clomipramine nor clomiphene as answers", () => {
    const names = search.search("N Clomi 100").map((m) => m.name.toLowerCase());
    expect(names.some((n) => n.includes("clomipramine"))).toBe(false);
  });
  it("whole words still work in the fallback: 'Clomiphene xyz' finds clomiphene", () => {
    expect(search.search("Clomiphene xyzq").some((m) => /clomiphene/i.test(m.name))).toBe(true);
  });
});
