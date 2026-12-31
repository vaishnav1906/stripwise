// Batch 6B: look-alike names shown by medicine, report buttons that name their product, insulin.
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { reportName } from "../src/components/TierView";
import en from "../src/locales/en.json";
import hi from "../src/locales/hi.json";
import mr from "../src/locales/mr.json";
import { compareGroup } from "../src/lib/compare";
import { isInsulin, isNarrowTherapeuticIndex } from "../src/lib/flags";
import { byMedicine, ingredientNames } from "../src/lib/lookalikes";
import { findRelease, parseMedicine } from "../src/lib/normalise";
import { buildCard } from "../src/lib/pharmacistCard";
import { createShardReader } from "../src/lib/shards";
import type { MovedFile, Product, ShardFile } from "../src/lib/shardTypes";

const json = <T,>(p: string) => JSON.parse(readFileSync(p, "utf8")) as T;
const reader = createShardReader(async (path) => json(`public${path}`));
const shards = readdirSync("public/data/shards").map((f) => [f.slice(0, 2), json<ShardFile>(`public/data/shards/${f}`)] as const);
const insulins = shards.flatMap(([s, f]) => Object.entries(f.g).filter(([, g]) => /\binsulin\b/.test(g[0]) && !g[0].includes("syringe")).map(([key, g]) => ({ shard: s, key, g })));

describe("'Did you mean': look-alike names under the medicine each one holds", () => {
  const hit = (id: string) => ({ id, shard: "aa" });
  const said: Record<string, string> = {
    a: "ranitidine=150 mg | tablet | immediate", b: "pantoprazole=40 mg | tablet | delayed", c: "ranitidine=300 mg | syrup | immediate",
    d: "domperidone=30 mg; pantoprazole=40 mg | capsule | sustained",
  };
  const product = async (id: string) => (said[id] ? { group: { descriptor: said[id] } } : null);
  it("one block per medicine, in the order of its closest name; strength and form don't split it, a second ingredient does", async () => {
    const m = await byMedicine(["a", "b", "c", "d"].map(hit), product);
    expect(m!.map((x) => [x.ingredients.join(" + "), x.hits.map((h) => h.id).join("")])).toEqual([["Ranitidine", "ac"], ["Pantoprazole", "b"], ["Domperidone + Pantoprazole", "d"]]);
  });
  it("says nothing when a composition is missing, fails or is too slow, rather than guess", async () => {
    expect(await byMedicine(["a", "x"].map(hit), product)).toBeNull();
    expect(await byMedicine([hit("a")], async () => { throw new Error("offline"); })).toBeNull();
    expect(await byMedicine([hit("a")], () => new Promise(() => undefined), 20)).toBeNull();
    expect(await byMedicine([], product)).toEqual([]);
  });
  it("real data: 'zantac' gives several medicines, each name under its own ingredients, none lost", async () => {
    const near = await reader.nearNames("zantac", 10);
    const m = (await byMedicine(near, reader.product))!;
    expect(m.length).toBeGreaterThan(1);
    expect(m.flatMap((x) => x.hits.map((h) => h.id)).sort()).toEqual(near.map((h) => h.id).sort());
    for (const x of m) for (const h of x.hits) expect(ingredientNames((await reader.product(h.id, h.shard))!.group.descriptor).sort()).toEqual([...x.ingredients].sort());
  });
});

describe("'Report price paid' names its product", () => {
  it("adds the pack only when one maker lists a name twice", () => {
    const p = (name: string, manufacturer: string, unitSize: string) => ({ name, manufacturer, unitSize }) as Product;
    const all = [p("Dolo", "Micro", "strip of 10"), p("Dolo", "Micro", "strip of 15"), p("Calpol", "GSK", "strip of 15"), p("Calpol", "Other", "strip of 15")];
    expect(all.map((x) => reportName(x, all))).toEqual(["Dolo, Micro, strip of 10", "Dolo, Micro, strip of 15", "Calpol, GSK", "Calpol, Other"]);
  });
});

describe("insulin", () => {
  it("'soluble' names a kind of insulin; soluble and dispersible tablets are still dispersible", () => {
    expect(findRelease("Soluble Insulin Injection IP 100 IU per ml")).toBe("immediate");
    expect(parseMedicine("Human Insulin/Soluble Insulin (30%) + Insulin Isophane/NPH (70%)", "injection").release).toBe("immediate");
    for (const s of ["Aspirin 75 mg Soluble Tablets", "Zinc Sulphate Dispersible Tablets 20 mg", "Amoxycillin 250 DT"]) expect(findRelease(s), s).toBe("dispersible");
  });
  it("no insulin carries a release label, and every one carries the caution", () => {
    expect(insulins.flatMap((x) => x.g[4]).length).toBe(144); // 115 until batch 11A read 29 more (strength per ml, or volume, taken from the name)
    for (const { g } of insulins) expect([g[0], g[2], g[3]]).toEqual([g[0], "immediate", 1]);
  });
  it("so no page offers another insulin as a saving", async () => {
    for (const { key } of insulins) {
      const group = (await reader.group(key))!;
      for (const p of group.products) {
        const c = compareGroup(group, p.id);
        expect([p.name, c.bestSavingId, c.caution.nti]).toEqual([p.name, null, true]);
      }
    }
  });
  it("the pharmacist's card says insulin, not 'modified-release' or 'narrow therapeutic index'", async () => {
    const group = (await reader.group(insulins.find((x) => x.g[0].includes("soluble insulin=30 %"))!.key))!;
    const text = JSON.stringify(buildCard({ group, comparison: compareGroup(group, group.products[0].id), prescribed: group.products[0] } as never));
    expect(text).toContain("Insulin. ");
    expect(text).not.toMatch(/Modified-release medicine|Narrow therapeutic|dispersible/);
  });
  it("a syringe is not an insulin, and other medicines are untouched", () => {
    expect(isInsulin("insulin syringe")).toBe(false);
    expect(isNarrowTherapeuticIndex("insulin glargine")).toBe(true);
    expect(isNarrowTherapeuticIndex("metformin")).toBe(false);
  });
  it("older links to the 90 that changed file (38 in 6B, more in 11A) still open", async () => {
    const { moved } = json<MovedFile>("public/data/moved.json");
    expect((await reader.product("br-nosuch", "a1"))).toBeNull();
    const ids = insulins.flatMap((x) => x.g[4].map((i) => i[0])).filter((id) => id in moved);
    expect(ids).toHaveLength(90);
    for (const id of ids) expect((await reader.product(id, moved[id] === "vd" ? "aa" : "vd"))?.product.id).toBe(id);
  });
});

describe("home and wording", () => {
  it("nothing fades the home search box in", () => {
    expect(readFileSync("src/index.css", "utf8")).not.toMatch(/\.hero \.search \{[^}]*animation/);
    expect(readFileSync("src/components/Layout.tsx", "utf8")).toContain('className={pathname === "/" ? undefined : "page-enter"}');
  });
  it("the new and changed strings exist in three languages and await review", () => {
    const csv = readFileSync("docs/qa/round2/review-package/language-review-package.csv", "utf8");
    for (const [k, st] of [["search.differentMedicines", "new"], ["search.didYouMeanNote", "wording changed"]]) {
      for (const d of [en, hi, mr] as unknown as Record<string, string>[]) expect(d[k], k).toBeTruthy();
      expect(csv).toMatch(new RegExp(`,${k.replace(".", "\\.")},.*batch 6B\\): ${st}\\. AWAITING NATIVE-SPEAKER REVIEW`));
    }
  });
});
