// Phase 2: the on-demand shards, the 3-tier comparison, pharmacy links and community price reports.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { rowsFromCsv } from "../scripts/build-data";
import { runPipeline } from "../scripts/ingest/pipeline";
import { buildShards, digestOf } from "../scripts/ingest/shards";
import { keyFromDescriptor, shardOf } from "../src/lib/canonical";
import { CAUTION_TEXT, compareGroup, isEstablished, storeRows } from "../src/lib/compare";
import { cleanSearchQuery, STORES } from "../src/lib/pharmacyLinks";
import { aggregate, LocalPriceReportStore, validateReport, type CommunityPriceReport } from "../src/lib/priceReports";
import { createShardReader } from "../src/lib/shards";
import type { Product, ProductGroup, ShardFile } from "../src/lib/shardTypes";

const fx = (f: string) => readFileSync(`data/fixtures/${f}`, "utf8");
const out = runPipeline({
  pmbi: { rows: rowsFromCsv(fx("sample.csv")), asOf: "2026-12-09", sourceName: "PMBI fixture" },
  brands: { text: fx("brands_spec.csv"), sourceName: "brands", sourceDate: "2022-11" },
  chains: { text: fx("chains.csv"), sourceName: "chains", sourceDate: "2022-11" },
});
const built = buildShards(out.skus, out.quarantined, { pmbi: { name: "PMBI", asOf: "2026-12-09" }, brands: { name: "A-Z", asOf: "2022-11", licence: "CC BY-SA 4.0" } });

/** The reader, served from the files the build made, as the browser would get them. */
function reader() {
  const files = new Map<string, unknown>();
  for (const [n, t] of built.shards) files.set(`/data/shards/${n}.json`, JSON.parse(t));
  for (const [n, t] of built.names) files.set(`/data/names/${n}.json`, JSON.parse(t));
  files.set("/data/manifest.json", built.manifest);
  const requested: string[] = [];
  const r = createShardReader(async (path) => {
    requested.push(path);
    return files.get(path) ?? null;
  });
  return { r, requested };
}
const sku = (name: string) => out.skus.find((s) => s.name === name)!;

describe("shards", () => {
  it("puts each equivalence group in the shard named by its key, with a descriptor that hashes back to the key", () => {
    for (const [name, text] of built.shards) {
      const file = JSON.parse(text) as ShardFile;
      for (const [key, [descriptor]] of Object.entries(file.g)) {
        expect(shardOf(key)).toBe(name);
        expect(keyFromDescriptor(descriptor)).toBe(key);
      }
    }
  });
  it("contains every SKU that passed the gate exactly once, and nothing quarantined", () => {
    const ids = [...built.shards.values()].flatMap((t) => Object.values((JSON.parse(t) as ShardFile).g).flatMap((g) => g[4].map((i) => i[0])));
    expect(ids.length).toBe(out.skus.length);
    expect(new Set(ids).size).toBe(ids.length);
    for (const q of out.quarantined) expect(ids).not.toContain(q.id);
    expect(built.manifest.counts.skus).toBe(out.skus.length);
    expect(built.manifest.quarantine).toEqual({ rows: out.quarantined.length, leaked: 0 });
    expect(built.manifest.digest).toBe(digestOf(built.shards));
  });
  it("refuses to build when a quarantined row slipped into the accepted list", () => {
    const leak = { ...out.quarantined[0] };
    expect(() => buildShards(out.skus, [{ ...leak, id: out.skus[0].id }], { pmbi: { name: "x", asOf: "y" }, brands: null })).toThrow(/quarantined rows reached the shards/);
  });
  it("is deterministic: the same input gives byte-identical files", () => {
    const again = buildShards([...out.skus].reverse(), out.quarantined, { pmbi: { name: "PMBI", asOf: "2026-12-09" }, brands: { name: "A-Z", asOf: "2022-11", licence: "CC BY-SA 4.0" } });
    expect(again.manifest.digest).toBe(built.manifest.digest);
  });
  it("loads a group by key, fetching only that one shard, once", async () => {
    const { r, requested } = reader();
    const key = sku("Dolo 650 Tablet").canonicalKey;
    const g = await r.group(key);
    await r.group(key);
    expect(g?.products.map((p) => p.name).sort()).toEqual(["Calpol 650 Tablet", "Dolo 650 Tablet", "Pacimol 650 Tablet", "Paracetamol 650 Tablet", "Paracetamol Tablets IP 650 mg"]);
    expect(requested).toEqual([`/data/shards/${shardOf(key)}.json`]);
    expect(await r.group("zzzzzzzzzzzzzzzzzzzzzz")).toBeNull();
  });
  it("finds brands as you type, ignoring case and spaces, and resolves the product", async () => {
    const { r } = reader();
    const hits = await r.searchNames("dolo 6");
    expect(hits.map((h) => h.name)).toEqual(["Dolo 650 Tablet"]);
    const found = await r.product(hits[0].id, hits[0].shard);
    expect(found?.product).toMatchObject({ name: "Dolo 650 Tablet", manufacturer: "Micro Labs Ltd", unitCount: 15, unitType: "tablet" });
    expect(found?.group.key).toBe(sku("Dolo 650 Tablet").canonicalKey);
    expect(await r.searchNames("d")).toEqual([]);
    expect(await r.searchNames("qqzz")).toEqual([]);
  });
  it("ignores shard names that aren't two letters or digits", async () => {
    const { r, requested } = reader();
    expect(await r.shard("../manifest")).toBeNull();
    expect(requested).toEqual([]);
  });
});

// ---- the 3-tier comparison ----

const P = (id: string, over: Partial<Product>): Product => ({
  id, source: "brand", name: id, manufacturer: "", unitSize: "strip of 10 tablets", unitCount: 10, unitType: "tablet", mrp: 0, unitPrice: null, ...over,
});
const priced = (id: string, mrp: number, over: Partial<Product> = {}) => P(id, { mrp, unitPrice: mrp / (over.unitCount ?? 10), ...over });
const G = (products: Product[], over: Partial<ProductGroup> = {}): ProductGroup => ({
  key: "k", descriptor: "paracetamol=650 mg | tablet | immediate", form: "tablet", release: "immediate", nti: false, products, ...over,
});

describe("3-tier comparison", () => {
  const group = G([
    priced("dolo", 30, { name: "Dolo 650", manufacturer: "Micro Labs Ltd" }),
    priced("calpol", 33.5, { name: "Calpol 650", manufacturer: "Glaxo SmithKline Pharmaceuticals Ltd" }),
    priced("cheapo", 15, { name: "Cheapo 650", manufacturer: "Tiny Pharma" }),
    priced("pacimol", 29, { name: "Pacimol 650", manufacturer: "Ipca Laboratories Ltd" }),
    P("noprice", { name: "Noprice 650" }),
    priced("ja-6", 8, { source: "pmbi", name: "Paracetamol Tablets IP 650 mg", drugCode: 6, unitCount: 15, unitSize: "15's" }),
    priced("dava", 12, { source: "chain", chain: "DavaIndia", name: "DavaIndia Paracetamol 650" }),
  ]);

  it("tier 1 is the searched brand with store rows; tier 2 other brands, cheapest per unit first", () => {
    const c = compareGroup(group, "dolo", { perDay: 3 });
    expect(c.tier1?.product.id).toBe("dolo");
    expect(c.tier2.map((a) => a.product.id)).toEqual(["cheapo", "pacimol", "calpol", "noprice"]);
    expect(c.tier2[0]).toMatchObject({ comparable: true, savingPerUnit: 1.5, savingPercent: 50, savingPerMonth: 135 });
    expect(c.tier2[2].savingPerUnit).toBeCloseTo(-0.35); // dearer: a negative saving, never shown as a saving
  });
  it("tier 3 is the official generic and the generic chains", () => {
    const c = compareGroup(group, "dolo");
    expect(c.tier3.janAushadhi.map((a) => a.product.drugCode)).toEqual([6]);
    expect(c.tier3.chains.map((a) => a.product.chain)).toEqual(["DavaIndia"]);
    // Stage 3: the badge only goes between prices of the same kind; the official generic's bigger saving (₹3.00 - ₹0.53)
    // is still shown, and is the one the spoken summary names (with the dates caveat)
    expect(c.bestSavingId).toBe("dava");
    expect(c.bestAnyId).toBe("ja-6");
  });
  it("filters tier 2 to established manufacturers only when asked", () => {
    expect(compareGroup(group, "dolo", { establishedOnly: true }).tier2.map((a) => a.product.id)).toEqual(["pacimol", "calpol"]);
    expect(isEstablished("Sun Pharmaceutical Industries Ltd")).toBe(true);
    expect(isEstablished("Dr Reddy's Laboratories Ltd")).toBe(true);
    expect(isEstablished("Glaxo SmithKline Pharmaceuticals Ltd")).toBe(true);
    expect(isEstablished("Plusvision Pharma")).toBe(false); // not USV
    expect(isEstablished("Sunways India")).toBe(false); // not Sun Pharma
  });
  it("NEVER compares prices across different units", () => {
    const creams = G([
      priced("tube-g", 60, { unitCount: 30, unitType: "g", unitSize: "tube of 30 gm Cream" }),
      priced("tube-ml", 30, { unitCount: 30, unitType: "ml", unitSize: "tube of 30 ml Cream" }),
      priced("tube-g2", 45, { unitCount: 30, unitType: "g", unitSize: "tube of 30 gm Cream" }),
    ], { form: "cream" });
    const c = compareGroup(creams, "tube-g");
    const ml = c.tier2.find((a) => a.product.id === "tube-ml")!;
    expect(ml).toMatchObject({ comparable: false, savingPerUnit: null, savingPercent: null, savingPerMonth: null });
    expect(c.tier2.find((a) => a.product.id === "tube-g2")).toMatchObject({ comparable: true, savingPerUnit: 0.5 });
    expect(c.bestSavingId).toBe("tube-g2"); // the cheaper ml tube can never win the badge
  });
  it("suppresses the best-saving badge and adds the caution for NTI and modified-release medicines", () => {
    for (const over of [{ nti: true }, { release: "sustained" as const }, { release: "delayed" as const }, { release: "dispersible" as const }, { release: "dissolving" as const }]) {
      const c = compareGroup(G(group.products, over), "dolo");
      expect(c.bestSavingId).toBeNull();
      expect(c.caution.text).toBe(CAUTION_TEXT);
      expect(c.tier2.length).toBeGreaterThan(0); // equivalents are still shown
      expect(c.tier3.janAushadhi.length).toBe(1);
    }
    expect(compareGroup(group, "dolo").caution.text).toBeNull();
  });
  it("shows no savings and no badge for a composition search with no brand", () => {
    const c = compareGroup(group, null);
    expect(c.tier1).toBeNull();
    expect(c.bestSavingId).toBeNull();
    expect(c.tier2.every((a) => a.savingPerUnit === null)).toBe(true);
  });
  it("starting from the official generic, tier 1 is empty and brands are listed without a fake 'saving'", () => {
    const c = compareGroup(group, "ja-6");
    expect(c.tier1).toBeNull();
    expect(c.tier2[0].savingPerUnit).toBeLessThan(0);
  });
});

describe("store rows", () => {
  const dolo = priced("dolo", 30, { name: "Dolo 650 Tablet", unitCount: 15, unitPrice: 2 });
  const now = new Date("2026-12-09T10:00:00Z");
  it("show the printed MRP and a 'check live price' link for every store, with no invented price", () => {
    const rows = storeRows(dolo, { mrpAsOf: "Nov 2022", now });
    expect(rows[0]).toMatchObject({ store: "local", url: null, price: { kind: "mrp", value: 30, asOf: "Nov 2022" } });
    expect(rows.slice(1).map((r) => r.name)).toEqual(["Wellness Forever", "PharmEasy", "Tata 1mg", "Apollo Pharmacy", "Netmeds"]);
    for (const r of rows.slice(1)) expect(r).toMatchObject({ price: { kind: "unknown" }, savingVsMrp: null });
  });
  it("use a cached price only while it is at most 7 days old, and say how old", () => {
    const rows = storeRows(dolo, { now, cached: [
      { productId: "dolo", store: "pharmeasy", sellingPrice: 25, observedAt: "2026-12-06T10:00:00Z" },
      { productId: "dolo", store: "netmeds", sellingPrice: 20, observedAt: "2026-11-20T10:00:00Z" },
    ] });
    expect(rows.find((r) => r.store === "pharmeasy")).toMatchObject({ price: { kind: "cached", value: 25, ageDays: 3 }, savingVsMrp: 5 });
    expect(rows.find((r) => r.store === "netmeds")?.price.kind).toBe("unknown");
  });
  it("use the community median when there is no fresh cached price", () => {
    const rows = storeRows(dolo, { now, community: [{ store: "Wellness Forever", medianUnitPrice: 1.7, count: 4, lastReportedAt: "2026-12-01T00:00:00Z" }] });
    expect(rows.find((r) => r.store === "wellness-forever")).toMatchObject({ price: { kind: "community", unitPrice: 1.7, count: 4 }, savingVsMrp: 4.5 });
  });
});

describe("pharmacy links", () => {
  it("builds a clean search link for each of the five stores", () => {
    const urls = Object.fromEntries(STORES.map((s) => [s.id, s.searchUrl("Dolo 650 Tablet")]));
    expect(urls).toEqual({
      "wellness-forever": "https://www.wellnessforever.com/search?q=Dolo%20650",
      pharmeasy: "https://pharmeasy.in/search/all?name=Dolo%20650",
      "tata-1mg": "https://www.1mg.com/search/all?name=Dolo%20650",
      apollo: "https://www.apollopharmacy.in/search-medicines/dolo%20650",
      netmeds: "https://www.netmeds.com/products?q=Dolo%20650",
    });
  });
  it("can't be turned into markup, a script or another site", () => {
    for (const s of STORES) {
      const url = new URL(s.searchUrl(`"><script>alert(1)</script>&x=javascript:alert(1)#frag`));
      expect(url.protocol).toBe("https:");
      // tags, quotes, a scheme and a fragment are all gone; leftover plain words are harmless search text
      expect(url.href).not.toMatch(/[<>"']|%3C|%3E|%22|javascript:|#frag/i);
      expect(url.hash).toBe("");
      expect(url.hostname).toMatch(/wellnessforever\.com$|pharmeasy\.in$|1mg\.com$|apollopharmacy\.in$|netmeds\.com$/);
    }
    expect(cleanSearchQuery("Augmentin 625 Duo Tablet")).toBe("Augmentin 625 Duo");
    expect(cleanSearchQuery("x".repeat(200)).length).toBe(60);
  });
});

describe("community price reports", () => {
  const base = { sku_id: "br-1", brand_name: "Dolo 650 Tablet", store_name: "Wellness Forever" as const, pack_size: 15, price_paid_inr: 25 };
  it("accepts a sensible price and works out the price per unit", () => {
    const r = validateReport(base, 2.0607, new Date("2026-12-09T00:00:00Z"));
    expect(r.ok && r.report).toMatchObject({ unit_price_inr: 1.6667, pack_size: 15, reported_at: "2026-12-09T00:00:00.000Z" });
  });
  it("refuses zero, negative, above 115% of MRP and below 5% of MRP", () => {
    expect(validateReport({ ...base, price_paid_inr: 0 }, 2.0607).ok).toBe(false);
    expect(validateReport({ ...base, price_paid_inr: -5 }, 2.0607).ok).toBe(false);
    expect(validateReport({ ...base, price_paid_inr: 2.0607 * 15 * 1.16 }, 2.0607).ok).toBe(false);
    expect(validateReport({ ...base, price_paid_inr: 2.0607 * 15 * 1.15 }, 2.0607).ok).toBe(true);
    expect(validateReport({ ...base, price_paid_inr: 1 }, 2.0607).ok).toBe(false);
  });
  it("refuses an unknown store, a silly pack and a malformed place", () => {
    expect(validateReport({ ...base, store_name: "Hacker Mart" as never }, 2).ok).toBe(false);
    expect(validateReport({ ...base, pack_size: 0 }, 2).ok).toBe(false);
    expect(validateReport({ ...base, pack_size: 1.5 }, 2).ok).toBe(false);
    expect(validateReport({ ...base, city_or_pincode: "<script>" }, 2).ok).toBe(false);
    expect(validateReport({ ...base, city_or_pincode: "411001" }, 2.0607).ok).toBe(true);
    expect(validateReport({ ...base, city_or_pincode: "Pune" }, 2.0607).ok).toBe(true);
  });
  it("aggregates the median per store over the last 30 days", () => {
    const at = (d: string, unit: number, store = "Wellness Forever"): CommunityPriceReport => ({ ...base, id: d + unit, store_name: store as never, unit_price_inr: unit, reported_at: d });
    const list = [at("2026-12-01T00:00:00Z", 1.6), at("2026-12-05T00:00:00Z", 1.8), at("2026-12-07T00:00:00Z", 1.7), at("2026-12-08T00:00:00Z", 1.9), at("2026-10-01T00:00:00Z", 0.5), at("2026-12-02T00:00:00Z", 2, "Netmeds")];
    const agg = aggregate(list, "br-1", new Date("2026-12-09T00:00:00Z"));
    expect(agg.find((a) => a.store === "Wellness Forever")).toEqual({ store: "Wellness Forever", medianUnitPrice: 1.75, count: 4, lastReportedAt: "2026-12-08T00:00:00Z" });
    expect(agg.find((a) => a.store === "Netmeds")?.count).toBe(1);
  });
  it("keeps reports on this device only, through the store interface", async () => {
    const mem = new Map<string, string>();
    const store = new LocalPriceReportStore({ getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v) });
    expect((await store.add(base, 2.0607)).ok).toBe(true);
    expect((await store.add({ ...base, price_paid_inr: 999 }, 2.0607)).ok).toBe(false);
    const list = await store.list("br-1");
    expect(list).toHaveLength(1);
    expect((await store.aggregate("br-1"))[0]).toMatchObject({ store: "Wellness Forever", count: 1 });
    await store.remove(list[0].id);
    expect(await store.list("br-1")).toHaveLength(0);
    mem.set("stripwise.prices.v1", "not json");
    expect(await store.list("br-1")).toEqual([]); // a broken entry never breaks the app
  });
});

import { nameFile } from "../src/lib/shardTypes";
describe("name index file names", () => {
  it("never uses a Windows device name (con, prn, aux, nul, com1, lpt1)", () => {
    expect(nameFile("con")).toBe("_con.json");
    expect(nameFile("aux")).toBe("_aux.json");
    expect(nameFile("com1")).toBe("_com1.json");
    expect(nameFile("co")).toBe("co.json");
    expect(nameFile("cof")).toBe("cof.json");
  });
});
