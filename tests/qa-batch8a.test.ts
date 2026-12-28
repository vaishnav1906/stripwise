// Batch 8A (re-audit of 28 Dec 2026, evening): a page that warns about a medicine's legal status never says where to buy it.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import en from "../src/locales/en.json";
import { compareGroup } from "../src/lib/compare";
import { createShardReader } from "../src/lib/shards";
import { comparisonSpeech } from "../src/lib/speech";

const reader = createShardReader(async (path) => JSON.parse(readFileSync(`public${path}`, "utf8")));

it("Listen on a product under review reads the warning, never 'no cheaper product was found'", async () => {
  const found = await reader.product("br-18s2w0t", "ql");
  const c = compareGroup(found!.group, "br-18s2w0t");
  expect(c.review).toBeTruthy();
  for (const lang of ["en", "hi", "mr"] as const) expect(comparisonSpeech(lang, c)).toContain(c.review);
  expect(comparisonSpeech("en", c)).toContain(en["banned.reviewTitle"]);
  expect(comparisonSpeech("en", c)).not.toContain(en["speech.noCheaper"]);
  expect(comparisonSpeech("en", { ...c, review: "single:G.S.R. 1(E)" })).toContain("This medicine may fall under a prohibition in India (G.S.R. 1(E))");
});
