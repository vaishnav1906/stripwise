// Stage 3, S3-5 DEVELOPMENT measure (not blind): re-scores the same 20 in-data diagnosis images with the new brand
// step, on the OCR text recorded before the fix. These images were used to find the fault, so the result is exposed.
// npx tsx docs/qa/scripts/r2s3-ocr-rescore.ts > docs/qa/evidence/R2S3-ocr-rescore-dev.txt
import { readFileSync, readdirSync } from "node:fs";
import { canonicalKey } from "../../../src/lib/canonical";
import { data } from "../../../src/lib/data";
import { parseMedicine } from "../../../src/lib/normalise";
import { brandsInText, catalogVocabulary, guessFromText } from "../../../src/lib/stripText";

const EXPECT: Record<string, string> = {
  "other-augmentin-625-combo.jpg": "Augmentin 625 Duo Tablet", "other-dolo-650.jpg": "Dolo 650 Tablet", "other-omez-20-capsule.jpg": "Omez 20mg Capsule",
  "other-pan-40-gastro-resistant.jpg": "PAN 40 Tablet", "other-telma-40.jpg": "Telma 40 Tablet", "other-thyronorm-50.jpg": "Thyronorm 50mcg Tablet",
};
const raw = JSON.parse(readFileSync("docs/qa/evidence/R2S3-ocr-raw.json", "utf8")) as { image: string; raw: string; confirmed: string | null }[];
const vocab = catalogVocabulary(data.catalog);
type Item = [string, number, string, ...unknown[]];
const groups = new Map<string, { source: string; name: string }[]>();
for (const f of readdirSync("public/data/shards"))
  for (const [k, g] of Object.entries(JSON.parse(readFileSync(`public/data/shards/${f}`, "utf8")).g) as [string, [string, string, string, number, Item[]]][])
    groups.set(k, g[4].map((it) => ({ source: ["pmbi", "brand", "chain"][it[1]], name: it[2] })));
const tally = { n: 0, correct: 0, wrong: 0, none: 0, choose: 0 };
for (const r of raw) {
  const want = r.image.startsWith("storvas-") ? "Storvas 10 Tablet" : EXPECT[r.image];
  if (!want) continue;
  tally.n++;
  const g = guessFromText(r.raw, vocab);
  const key = g.composition ? canonicalKey(parseMedicine(g.composition, g.form ?? "tablet")) : null;
  const ps = key ? groups.get(key) ?? [] : [];
  const found = brandsInText(r.raw, ps, vocab);
  const brands = new Set(ps.filter((p) => p.source !== "pmbi").map((p) => p.name.toLowerCase()));
  let out: string;
  if (found.length) {
    const ok = found[0].name.toLowerCase().split(/[^a-z0-9]+/)[0] === want.toLowerCase().split(/[^a-z0-9]+/)[0];
    out = ok ? `CORRECT  ${found[0].name}` : `WRONG    offered ${found[0].name}`;
    tally[ok ? "correct" : "wrong"]++;
  } else if (brands.size > 0 && brands.size <= 3) { out = `CHOOSE   from ${[...brands].join(" / ")}`; tally.choose++; }
  else { out = `NONE     (${g.composition ? `composition read, ${brands.size} brands` : "no composition"})`; tally.none++; }
  console.log(`${r.image.padEnd(42)} ${out}`);
}
console.log("\n", tally, "\nbefore the fix (same images): 9 / 20 confirmed");
