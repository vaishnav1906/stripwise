// Batch 6A (re-audit of 27 Dec 2026): Saridon's note, the hold on "Cold" products, groups on the schedules, amounts.
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "../src/locales/en.json";
import hi from "../src/locales/hi.json";
import mr from "../src/locales/mr.json";
import { compareGroup } from "../src/lib/compare";
import { courtCase } from "../src/lib/courtCases";
import { householdLine, type HouseholdInput } from "../src/lib/household";
import { GROUPS, keys, scheduleFor } from "../src/lib/schedules";
import { createShardReader } from "../src/lib/shards";
import type { MovedFile, ShardFile } from "../src/lib/shardTypes";
import { comparisonSpeech } from "../src/lib/speech";
import type { Form } from "../src/lib/types";

const json = <T,>(p: string) => JSON.parse(readFileSync(p, "utf8")) as T;
const DICTS = { en, hi, mr } as unknown as Record<"en" | "hi" | "mr", Record<string, string>>;
const reader = createShardReader(async (path) => json(`public${path}`));
const kind = (salt: string, form: Form = "tablet") => {
  const r = scheduleFor([salt], form);
  return r.kind === "scheduled" ? r.schedule : r.kind === "unlisted" ? (r.group ? `group:${r.group}` : "unlisted") : r.kind;
};

describe("Saridon: before the courts, neither banned nor fine", () => {
  it("is recognised whatever the strengths and order, and nothing else is", () => {
    expect(courtCase(["caffeine", "paracetamol", "propyphenazone"])).not.toBeNull();
    expect(courtCase(["paracetamol", "caffeine"])).toBeNull();
    expect(courtCase(["paracetamol", "propyphenazone"])).toBeNull();
    expect(courtCase(["paracetamol", "caffeine", "phenylephrine"])).toBeNull();
  });
  it("matches the entry our own record holds as stayed", () => {
    const fdcs = json<{ fdcs: { ingredients: string[]; notification: string; status: string }[] }>("data/curated/banned-fdcs.json").fdcs;
    const e = fdcs.find((f) => f.notification === "S.O. 4689(E)")!;
    expect(e.status).toBe("stayed");
    expect(courtCase(e.ingredients)?.notification).toBe(e.notification);
  });
  it("carries the note into the comparison and the spoken summary; no text calls it banned", async () => {
    const found = (await reader.product("br-yf9mjb", "ar"))!;
    const c = compareGroup(found.group, found.product.id);
    expect(c.court).not.toBeNull();
    expect(comparisonSpeech("en", c)).toContain(en["court.title"]);
    expect(`${en["court.title"]} ${en["court.text"]}`).not.toMatch(/banned|illegal/i);
  });
});

describe("products on hold", () => {
  const held = ["br-512s6y", "br-vyanim", "br-1tgcgqx", "br-yo88az", "br-ins6gm"];
  it("the five 'Cold' products are in no data file and can't be searched, and the app knows their names", async () => {
    const all = readdirSync("public/data/shards").map((f) => readFileSync(`public/data/shards/${f}`, "utf8")).join("");
    for (const id of held) {
      expect(all.includes(`"${id}"`), id).toBe(false);
      expect(await reader.heldName(id), id).toMatch(/Cold/);
    }
    for (const n of ["Lupisulide Cold", "Cetmet Cold", "Suhit Cold"]) {
      expect(await reader.searchNames(n), n).toEqual([]);
      expect((await reader.heldNames(n)).length, n).toBe(1);
    }
    expect(await reader.heldName("br-4oid1e")).toBeNull();
    expect(await reader.heldNames("dolo")).toEqual([]);
  });
  it("the makers' plain products stay", async () => {
    for (const n of ["Lupisulide Tablet", "Cetcip Tablet", "Ambrolite Syrup"]) expect((await reader.searchNames(n)).length, n).toBeGreaterThan(0);
  });
});

describe("links to products whose file changed", () => {
  it("every one still opens from its old address, and a wrong address still finds nothing", async () => {
    const { moved } = json<MovedFile>("public/data/moved.json");
    expect(Object.keys(moved)).toHaveLength(322); // 193 in batch 6A, 38 insulins in 6B; 91 insulins and wrongly called tablets in 11A
    for (const [id, now] of Object.entries(moved)) expect((await reader.product(id, now === "vd" ? "aa" : "vd"))?.product.id, id).toBe(id);
    expect(await reader.product("br-nosuch", "vd")).toBeNull();
    expect(await reader.product("constructor", "vd")).toBeNull();
  });
});

describe("Can I buy it myself?", () => {
  it("group members are 'may need a prescription', never shown as settled, and none is named by the schedules", () => {
    for (const [g, { members }] of Object.entries(GROUPS)) for (const m of members) {
      expect(kind(m), m).toBe(`group:${g}`);
      expect(keys.get(m), m).toBeUndefined();
    }
  });
  it("emergency contraception is left for the reviewer", () => {
    expect(kind("levonorgestrel")).toBe("unlisted");
    expect(kind("ulipristal acetate")).toBe("unlisted");
  });
  it("medicines the schedule names under another spelling, and promethazine, are found", () => {
    for (const s of ["phenobarbitone", "ornidazole", "fosphenytoin", "somatropin", "galantamine"]) expect(kind(s), s).toBe("H");
    for (const s of ["promethazine", "tamoxifen", "busulfan"]) expect(kind(s), s).toBe("G");
  });
  it("another spelling never turns a cream or drop into 'usually yes'", () => {
    for (const s of ["ornidazole", "tamoxifen"]) for (const f of ["gel", "cream", "drops"] as Form[]) expect(kind(s, f), `${s} ${f}`).toBe("unlisted");
  });
  it("no longer says a pharmacist can usually sell it, and says how old the text is", () => {
    for (const d of Object.values(DICTS)) expect(d["sched.source"]).toContain("2021");
    expect(en["sched.unlisted.text"]).not.toMatch(/usually sell/);
    expect(en["sched.unlisted.text"]).toMatch(/ask a pharmacist or doctor/);
  });
  it("every medicine whose brand only a doctor should change, or in a group, is without shop links (rule in TierView)", () => {
    expect(readFileSync("src/components/TierView.tsx", "utf8")).toContain('rxOnly || c.review || c.court || c.caution.text || (sched.kind === "unlisted" && sched.group)');
  });
});

describe("above 10 a day: the cost, never a saving", () => {
  const base: HouseholdInput = { current: { name: "A", unitPrice: 3, unitType: "tablet" }, brand: null, generic: { name: "G", unitPrice: 1, unitType: "tablet" }, unitsPerMonth: 3000, choice: "generic" };
  it("whatever option is chosen", () => {
    expect(householdLine({ ...base, noSaving: true })).toMatchObject({ currentMonthly: 9000, chosenMonthly: 9000, monthlySaving: 0, potentialMonthlySaving: null });
    expect(householdLine(base).monthlySaving).toBe(6000);
  });
});

describe("wording", () => {
  it("every new or changed string exists in three languages and awaits review", () => {
    const csv = readFileSync("docs/qa/round2/review-package/language-review-package.csv", "utf8");
    const added = ["court.title", "court.text", "held.title", "held.text", "sched.group.title", "sched.group.text", "sched.group.chip", ...Object.keys(GROUPS).map((g) => `sched.group.${g}`), "amount.cost", "list.typeMonthly"];
    for (const k of [...added, "sched.unlisted.text", "sched.source", "amount.confirmed"]) {
      for (const [l, d] of Object.entries(DICTS)) expect(d[k], `${l} ${k}`).toBeTruthy();
      expect(csv, k).toMatch(new RegExp(`,${k.replace(/\./g, "\\.")},.*batch 6A\\): (new|wording changed)\\. AWAITING NATIVE-SPEAKER REVIEW`));
    }
  });
});

describe("a strength typed in grams per millilitre finds its products again", () => {
  it("the data files and the app write the same strength", () => {
    const groups = readdirSync("public/data/shards").flatMap((f) => Object.values(json<ShardFile>(`public/data/shards/${f}`).g));
    expect(groups.filter((g) => / g\/ml/.test(g[0]))).toEqual([]);
  });
});
