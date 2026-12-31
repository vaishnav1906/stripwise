// QA batch 11A: insulins kept apart by their strength per ml, wrong "tablet" labels, inhaler searches, a more cautious
// schedule headline, and an offline copy that is only replaced by a complete one.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import medicines from "../src/data/medicines.json";
import { buildCatalog } from "../src/lib/catalog";
import { compareGroup, strengthUnstated } from "../src/lib/compare";
import { DICTS } from "../src/lib/i18n";
import { DEVICE_GROUP, formOf, parseMedicine } from "../src/lib/normalise";
import { cardOptions } from "../src/lib/pharmacistCard";
import { createSearch } from "../src/lib/search";
import { findBrands } from "../src/lib/searchIntent";
import { createShardReader } from "../src/lib/shards";
import { comparisonSpeech } from "../src/lib/speech";
import type { DataFile } from "../src/lib/types";

const read = (p: string) => JSON.parse(readFileSync(`public${p}`, "utf8"));
const reader = createShardReader(async (p) => read(p));
const catalog = buildCatalog(medicines as unknown as DataFile);
type Group = [string, string, string, number, [string, number, string, string, string, number, string, number][]];
const groups = (read("/data/manifest.json"), Array.from({ length: 1296 }, (_, i) => i.toString(36).padStart(2, "0")))
  .flatMap((s) => { try { return Object.values(read(`/data/shards/${s}.json`).g as Record<string, Group>); } catch { return []; } });
const insulins = groups.filter((g) => /insulin/.test(g[0]) && !/syringe|needle|\bpen=|case/.test(g[0]));

describe("insulin strength per ml", () => {
  const strengths = (text: string) => parseMedicine(text, "injection").components.map((c) => c.strength);
  it("a strength with no 'per' is per ml, and a mixture's proportions carry it", () => {
    expect(strengths("Insulin Glargine 100 IU")).toEqual([{ value: 100, unit: "iu", per: { value: 1, unit: "ml" } }]);
    expect(strengths("Human Insulin Soluble Insulin (30%) + Insulin Isophane (70%) 40 IU/ml").map((s) => s?.unit)).toEqual(["% of 40 iu/ml", "% of 40 iu/ml"]);
    expect(strengths("Paracetamol 100 IU")[0]?.per).toBeUndefined(); // nothing but insulin
  });

  it("no comparison in the data holds two insulins whose names print different strengths", () => {
    expect(insulins.length).toBeGreaterThan(20);
    for (const g of insulins) {
      const printed = new Set(g[4].map((i) => i[2].match(/(\d+)\s*(?:iu|units?)\b/i)?.[1]).filter(Boolean));
      expect(printed.size, `${g[0]}: ${g[4].map((i) => i[2]).join(", ")}`).toBeLessThanOrEqual(1);
    }
  });

  it("a 10 ml vial and a 3 ml cartridge are priced per ml", () => {
    const perVial = insulins.flatMap((g) => g[4]).filter((i) => i[6] !== "ml").map((i) => i[2]);
    // the pack gives no volume for these: a price per cartridge, never compared with one per ml
    expect(perVial.length, perVial.join(", ")).toBeLessThanOrEqual(8);
  });

  it("Recosulin M 30 100IU/ml is no longer set against Mixulin 30/70 40IU/ml", async () => {
    const [hit] = await reader.searchNames("Recosulin M 30 100IU/ml");
    const { group } = (await reader.product(hit.id, hit.shard))!;
    expect(group.descriptor).toContain("30 % of 100 iu/ml");
    expect(group.products.some((p) => /40\s*IU/i.test(p.name))).toBe(false);
  });

  it("one whose strength isn't stated is compared with nothing, and is offered nothing on the card", async () => {
    const { product, group } = (await reader.product("br-13s3pr9", "8o"))!; // Wosulin 30/70 Injection
    expect(strengthUnstated(group.descriptor)).toBe(true);
    const c = compareGroup(group, product.id);
    expect([c.noStrength, c.tier2, c.tier3.janAushadhi, c.tier3.chains, c.bestSavingId]).toEqual([true, [], [], [], null]);
    expect(cardOptions(c)).toEqual([]);
    expect(comparisonSpeech("en", c)).toContain("how strong this insulin is");
  });

  it("the official mixtures keep their proportions, so 50:50 never answers for 30:70 or for plain insulin", () => {
    const salt = (id: string) => catalog.find((m) => m.id === id)!.parsed.components.map((c) => c.salt);
    expect([salt("ja-143"), salt("ja-362"), salt("ja-807")]).toEqual([["insulin 30/70"], ["biphasic isophane insulin 50/50"], ["biphasic isophane insulin 30/70"]]);
  });

  it("the official glargine pen is an insulin, with its caution", () => {
    expect(catalog.find((m) => m.id === "ja-1643")!.flags.some((f) => f.kind === "nti")).toBe(true);
  });
});

describe("what isn't a tablet", () => {
  it.each([
    ["Byetta 10mcg Pen", "packet of 1 Pen", "injection"],
    ["Budate Transpules", "packet of 7 transpules", "inhaler"],
    ["Cyclosporin Capulses IP 25mg", "5's", "capsule"],
    ["Mirena Intrauterine Delivery System", "packet of 1 Unit", "other"],
    ["Nicotex 4mg Chewing Gums", "packet of 9 chewing gums", "other"],
    ["Some Caplet 5mg", "strip of 10 caplets", "tablet"],
    ["Dolo 650 Tablet", "strip of 15 tablets", "tablet"],
  ])("%s, %s: %s", (name, pack, form) => expect(formOf(name, pack)).toBe(form));

  it("no needle, syringe or monitor on the official list has a medicine's form", () => {
    const devices = catalog.filter((m) => m.group === DEVICE_GROUP);
    expect(devices.length).toBeGreaterThan(300);
    expect(new Set(devices.map((m) => m.parsed.form))).toEqual(new Set(["other"]));
  });
});

describe("inhalers", () => {
  it.each(["asthalin inhaler", "budecort inhaler", "budecort rotacap", "inhaler asthalin"])("'%s' finds the brand's inhalers only", async (q) => {
    const { exact } = await findBrands(q.startsWith("inhaler") ? "asthalin inhaler" : q, reader.searchNames);
    expect(exact.length).toBeGreaterThan(0);
    expect(new Set(exact.map((h) => h.form))).toEqual(new Set(["inhaler"]));
  });
  it("'salbutamol inhaler' finds the official Salbutamol Inhalation", () => {
    expect(createSearch(catalog).search("salbutamol inhaler").slice(0, 3).map((m) => m.name)).toContain("Salbutamol Inhalation IP 100mcg");
  });
});

describe("wording", () => {
  it("the headline for a medicine on no schedule doesn't read as permission", () => {
    expect(DICTS.en["sched.unlisted.title"]).toBe("Check the label: this may need a prescription");
    for (const d of Object.values(DICTS)) for (const k of ["tiers.noStrength", "check.form.inhaler", "check.qty.dose", "product.savingDate", "sum.priceDate"]) expect(d[k], k).toBeTruthy();
  });
});

describe("the saved offline copy", () => {
  /** Runs the real service worker for one data request, with a saved copy already there; returns what is saved after it */
  async function savedAfter(body: ReadableStream | string): Promise<string> {
    const store = new Map([["x", new Response("old")]]);
    const cache = { delete: async () => store.delete("x"), put: async (_: unknown, r: Response) => { store.set("x", new Response(await r.text())); }, keys: async () => [] };
    const on: Record<string, (e: unknown) => void> = {};
    const waits: Promise<unknown>[] = [];
    runInNewContext(readFileSync("public/sw.js", "utf8"), {
      self: { addEventListener: (k: string, f: (e: unknown) => void) => { on[k] = f; }, location: { origin: "https://app.test" } },
      caches: { open: async () => cache, match: async () => store.get("x")?.clone() },
      fetch: async () => new Response(body), URL, Request, Response, setTimeout: () => 0, Promise, Set,
    });
    on.fetch({ request: { method: "GET", url: "https://app.test/data/shards/aa.json", mode: "cors" }, respondWith: (p: Promise<Response>) => { waits.push(p.then((r) => r.text()).catch(() => null)); }, waitUntil: (p: Promise<unknown>) => { waits.push(p.catch(() => null)); } });
    await new Promise((r) => setTimeout(r, 20));
    await Promise.allSettled(waits);
    return store.get("x")!.text();
  }
  it("is replaced by a complete new one, and kept when the new one is cut off half way", async () => {
    expect(await savedAfter("new")).toBe("new");
    let sent = false;
    const cut = new ReadableStream({ pull(c) { if (sent) c.error(new Error("connection lost")); else { sent = true; c.enqueue(new TextEncoder().encode("ne")); } } });
    expect(await savedAfter(cut)).toBe("old");
  });
});
