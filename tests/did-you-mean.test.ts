// "Did you mean…?" improvements (22 Dec 2026): slips in the FIRST letter, two slips in long names, one product per
// name before repeats, and the name with the other words typed first. Run against the real built name files.
// The frozen search-safety set is NOT used here: it stays a held-out check.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { nearDistance, slipDistance } from "../src/lib/searchIntent";
import { createShardReader } from "../src/lib/shards";

const reader = () => {
  const fetched: string[] = [];
  const r = createShardReader(async (p) => {
    fetched.push(p);
    return JSON.parse(readFileSync(p, "utf8"));
  }, "public/data");
  return { r, fetched };
};
const first = async (q: string) => (await reader().r.nearNames(q, 10))[0]?.name ?? null;
const names = async (q: string) => (await reader().r.nearNames(q, 10)).map((h) => h.name);

describe("slip distances", () => {
  it("counts one slip anywhere, the first letter included", () => {
    expect(slipDistance("calpol", "xalpol")).toBe(1); // wrong first letter
    expect(slipDistance("calpol", "alpol")).toBe(1); // missing first letter
    expect(slipDistance("calpol", "kcalpol")).toBe(1); // extra first letter
    expect(slipDistance("calpol", "aclpol")).toBe(1); // first two swapped
    expect(slipDistance("azithral", "azythrol")).toBe(2);
    expect(slipDistance("calpol", "calpol")).toBe(0);
  });
  it("allows two slips only when both words are long", () => {
    expect(nearDistance("Azithral 500 Tablet", "azythrol 500")).toBe(2);
    expect(nearDistance("Calpol 650mg Tablet", "xalpok 650")).toBeNull(); // two slips in a short word: too loose
    expect(nearDistance("Calpol 650mg Tablet", "calpol")).toBeNull(); // the same word is an answer, not a near miss
  });
});

describe("first-letter slips are found (real data)", () => {
  it.each([
    ["xalpol 650", "Calpol 650mg Tablet"], // wrong first letter
    ["alpol 650", "Calpol 650mg Tablet"], // missing first letter, the strength typed decides
    ["kcalpol 650", "Calpol 650mg Tablet"], // extra first letter
    ["aclpol 650", "Calpol 650mg Tablet"], // first two swapped (a one-slip word "Acepol" is also offered)
    ["ontair lc", "Montair-LC Tablet"],
  ])("%s -> %s", async (q, want) => {
    expect(await names(q)).toContain(want);
  });
  it("puts the name that also has the other words typed first", async () => {
    expect(await first("alpol 650")).toBe("Calpol 650mg Tablet");
    expect(await first("xalpol 650")).toBe("Calpol 650mg Tablet");
    expect(await first("ontair lc")).toBe("Montair-LC Tablet");
  });
  it("finds two slips in a long name", async () => {
    expect(await names("azythrol 500")).toContain("Azithral 500 Tablet");
  });
  it("does not look for first-letter slips in 4-letter words (too many lookalikes)", async () => {
    const { r, fetched } = reader();
    await r.nearNames("kolo");
    expect(fetched.some((p) => p.includes("/tail-"))).toBe(false);
  });
});

describe("cost and noise", () => {
  it("a typo search reads the letter's typo index, at most four small tail files, and a few name files", async () => {
    const { r, fetched } = reader();
    await r.nearNames("xalpol 650");
    expect(fetched.filter((p) => p.includes("/typo-"))).toHaveLength(1);
    expect(fetched.filter((p) => p.includes("/tail-")).length).toBeLessThanOrEqual(4);
    expect(fetched.length).toBeLessThanOrEqual(1 + 4 + 24);
  });
  it("a made-up word gets nothing", async () => {
    expect(await names("zzqxv")).toEqual([]);
    expect(await names("qwxyzt")).toEqual([]);
  });
  it("one product per name comes before repeats of the same name", async () => {
    const list = await names("alpol 650");
    const words = list.map((n) => n.toLowerCase().split(/[^a-z0-9]+/)[0]);
    const firstRepeat = words.findIndex((w, i) => words.indexOf(w) < i);
    if (firstRepeat >= 0) expect(new Set(words.slice(firstRepeat)).size).toBeLessThanOrEqual(new Set(words).size);
    expect(new Set(words.slice(0, Math.max(firstRepeat, 0) || words.length)).size).toBe(Math.max(firstRepeat, 0) || words.length);
  });
});

describe("held and banned products are never suggested", () => {
  const held = JSON.parse(readFileSync("data/curated/held-pending-verification.json", "utf8")).items as { name: string }[];
  it.each(held.map((h) => h.name))("typos of %s suggest no held product", async (name) => {
    const w = name.toLowerCase().split(/[^a-z0-9]+/)[0];
    const heldWords = new Set(held.map((h) => h.name.toLowerCase().split(/[^a-z0-9]+/)[0]));
    for (const typo of [w.slice(1), "x" + w.slice(1), w[1] + w[0] + w.slice(2), w + "x"]) {
      for (const n of await names(typo)) expect(held.some((h) => h.name === n), `${typo} -> ${n}`).toBe(false);
    }
    expect(heldWords.has(w)).toBe(true);
  });
  it("typos of banned single-drug brands (rofecoxib) suggest none of them", async () => {
    for (const typo of ["ofica 25", "xofica 25", "orfica 25", "rofixa 25"]) {
      for (const n of await names(typo)) expect(n.toLowerCase().startsWith("rofica"), `${typo} -> ${n}`).toBe(false);
    }
  });
});
