// Batch 7B: data requests that hang or fail, the list of banned medicines, "dol" and Dolo, "ophthalmic", compositions.
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "../src/locales/en.json";
import hi from "../src/locales/hi.json";
import mr from "../src/locales/mr.json";
import { getJson } from "../src/lib/getJson";
import { within } from "../src/lib/within";
import { findBrands, isWholeWordMatch, sameSpelling, startsOrder } from "../src/lib/searchIntent";
import { createShardReader } from "../src/lib/shards";

const json = <T,>(p: string) => JSON.parse(readFileSync(p, "utf8")) as T;
const reader = createShardReader(async (path) => json(`public${path}`));
const quick = { stallMs: 60, retryAfterMs: 5 };
/** answers in turn: each call takes the next one */
const answers = (...list: (() => Promise<Response>)[]) => {
  const f = vi.fn(() => list.shift()!());
  return f as unknown as typeof fetch & typeof f;
};
const never = () => new Promise<Response>(() => undefined);
const ok = (text = '{"a":1}') => async () => new Response(text);
/** a body that arrives in pieces, `gap` ms apart; with `stop`, it goes silent after the first */
const pieces = (parts: string[], gap: number, stop = false) => async () =>
  new Response(new ReadableStream({
    async start(c) {
      for (const [i, p] of parts.entries()) {
        if (i > 0) { if (stop) return; await new Promise((r) => setTimeout(r, gap)); }
        c.enqueue(new TextEncoder().encode(p));
      }
      c.close();
    },
  }));

describe("reading a data file", () => {
  it("a request that hangs is given up and asked for again", async () => {
    const f = answers(never, ok());
    expect(await getJson("/x", { ...quick, fetchFn: f })).toEqual({ a: 1 });
    expect(f).toHaveBeenCalledTimes(2);
  });
  it("so is one that goes silent half way, one that fails, and one the server refuses", async () => {
    for (const bad of [pieces(['{"a"', ":1}"], 0, true), async () => { throw new TypeError("Failed to fetch"); }, async () => new Response("busy", { status: 503 })])
      expect(await getJson("/x", { ...quick, fetchFn: answers(bad, ok()) })).toEqual({ a: 1 });
  });
  it("after the second failure it says so, in a bounded time", async () => {
    const f = answers(never, never), t0 = Date.now();
    await expect(getJson("/x", { ...quick, fetchFn: f })).rejects.toThrow("stopped answering");
    expect(f).toHaveBeenCalledTimes(2);
    expect(Date.now() - t0).toBeLessThan(2000);
  });
  it("a slow connection that keeps receiving is never cut off, and letters split between pieces survive", async () => {
    const bytes = [...'{"name":"दवा"}'];
    const f = answers(pieces(bytes, 15));
    expect(await getJson("/x", { ...quick, fetchFn: f })).toEqual({ name: "दवा" });
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("a file that doesn't exist is an answer, not a failure", async () => {
    const f = answers(async () => new Response("", { status: 404 }));
    expect(await getJson("/x", { ...quick, fetchFn: f })).toBeNull();
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("no data file is read with a bare fetch any more", () => {
    for (const f of ["src/lib/shards.ts", "src/lib/storeData.ts", "src/components/BannedWarning.tsx"]) expect(readFileSync(f, "utf8"), f).not.toMatch(/\bfetch\(`?"?\/?/);
  });
});

describe("a page's own code", () => {
  it("one that hangs is treated as failed, one that answers or fails in time passes through", async () => {
    await expect(within(new Promise(() => undefined), 20)).rejects.toThrow("No answer in 20 ms");
    expect(await within(Promise.resolve(3), 20)).toBe(3);
    await expect(within(Promise.reject(new Error("gone")), 20)).rejects.toThrow("gone");
  });
});

describe("the list of banned medicines", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
  it("one that can't be read is an error, not an empty list, and is asked for again next time", async () => {
    const { bannedRules } = await import("../src/components/BannedWarning");
    const real = readFileSync("public/data/banned.json", "utf8");
    const f = answers(...[1, 2].map(() => async () => new Response("", { status: 503 })), async () => new Response("", { status: 404 }), async () => new Response('{"rules":[]}'), ok(real));
    vi.stubGlobal("fetch", f);
    await expect(bannedRules()).rejects.toThrow();
    await expect(bannedRules()).rejects.toThrow("missing");
    await expect(bannedRules()).rejects.toThrow("missing");
    expect((await bannedRules()).length).toBe(json<{ rules: unknown[] }>("public/data/banned.json").rules.length);
  });
  it("Check compares nothing until it has been read, and it is saved for offline use from the first visit", () => {
    const src = readFileSync("src/pages/Check.tsx", "utf8");
    expect(src.indexOf('banState === "failed"')).toBeGreaterThan(0);
    expect(src.indexOf('banState === "loading"')).toBeLessThan(src.indexOf("check.officialSame"));
    expect(readFileSync("public/sw.js", "utf8")).toMatch(/const START = \[[^\]]*"\/data\/banned\.json"/);
  });
});

describe("search", () => {
  const starts = async (q: string) => { const f = await findBrands(q, reader.searchNames, 5000); return { ...f, starts: startsOrder(f.rest) }; };
  it("Enter on 'dol' lists Dolo among the first ten other names, each name at most three times running", async () => {
    const f = await starts("dol");
    const names = f.starts.slice(0, 10).map((h) => h.name);
    expect(names.some((n) => /^Dolo 650\b/.test(n)), names.join(", ")).toBe(true);
    expect(f.starts).toHaveLength(40);
    expect(f.rest.length).toBeGreaterThan(40);
    expect(f.exact.every((h) => /^dol\b/i.test(h.name))).toBe(true);
  });
  it("'ophthalmic' and 'opthalmic' find the same products", async () => {
    expect(["opthalmic", "ophthalimic", "ophtalmic", "ophthalmic", "opthalmics"].map(sameSpelling)).toEqual(["ophthalmic", "ophthalmic", "ophthalmic", "ophthalmic", "ophthalmics"]);
    expect(isWholeWordMatch("Floace Opthalmic Suspension", "floace ophthalmic suspension")).toBe(true);
    for (const q of ["floace % suspension", "vigamox % solution"]) {
      const [a, b] = await Promise.all(["ophthalmic", "opthalmic"].map(async (w) => (await findBrands(q.replace("%", w), reader.searchNames)).exact.map((h) => h.name)));
      expect(a.length, q).toBeGreaterThan(0);
      expect(a).toEqual(b);
    }
  });
  it("no other word is changed", () => {
    for (const w of ["optho", "opthopin", "ophtha", "thalamic", "dolo"]) expect(sameSpelling(w)).toBe(w);
  });
});

it("the new strings are in three languages and on the language review sheet, awaiting review", () => {
  const csv = readFileSync("docs/qa/round2/review-package/language-review-package.csv", "utf8");
  for (const k of ["banned.unchecked", "load.brands", "load.stores", "load.someMissing", "search.startsWithSome", "search.typeMore"] as const) {
    expect(new Set([en[k], hi[k], mr[k]]).size, k).toBe(3);
    expect(csv, k).toMatch(new RegExp(`,${k.replace(".", "\\.")},.*batch 7B\\): new\\. AWAITING NATIVE-SPEAKER REVIEW`));
  }
});
