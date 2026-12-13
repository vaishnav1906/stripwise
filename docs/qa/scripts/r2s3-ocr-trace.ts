// Stage 3 planning (read-only): trace where brand confirmation is lost, step by step, for each test image whose
// brand is in the data. Uses the app's own functions on the raw text the photo reader produced.
// npx tsx docs/qa/scripts/r2s3-ocr-trace.ts > docs/qa/evidence/R2S3-ocr-trace.txt
import { readFileSync, readdirSync } from "node:fs";
import { canonicalDescriptor } from "../../../src/lib/canonical";
import { data } from "../../../src/lib/data";
import { parseMedicine } from "../../../src/lib/normalise";
import { catalogVocabulary, guessFromText } from "../../../src/lib/stripText";

const EXPECT: Record<string, string> = {
  "other-augmentin-625-combo.jpg": "Augmentin 625 Duo Tablet", "other-dolo-650.jpg": "Dolo 650 Tablet", "other-omez-20-capsule.jpg": "Omez 20mg Capsule",
  "other-pan-40-gastro-resistant.jpg": "PAN 40 Tablet", "other-telma-40.jpg": "Telma 40 Tablet", "other-thyronorm-50.jpg": "Thyronorm 50mcg Tablet",
};
const raw = JSON.parse(readFileSync("docs/qa/evidence/R2S3-ocr-raw.json", "utf8")) as { image: string; raw: string; confirmed: string | null }[];
const vocab = catalogVocabulary(data.catalog);
// all brand names with their group descriptor, from the live data
const byName = new Map<string, string>();
for (const f of readdirSync("public/data/shards"))
  for (const g of Object.values(JSON.parse(readFileSync(`public/data/shards/${f}`, "utf8")).g) as [string, string, string, number, [string, number, string][]][])
    for (const it of g[4]) byName.set(it[2], g[0]);
const stage = new Map<string, number>();
for (const r of raw) {
  const want = r.image.startsWith("storvas-") ? "Storvas 10 Tablet" : EXPECT[r.image];
  if (!want) continue;
  const g = guessFromText(r.raw, vocab);
  const wantDesc = byName.get(want) ?? "(brand not in data)";
  const brandFirst = want.toLowerCase().split(/[^a-z0-9]+/)[0];
  const readDesc = g.composition ? canonicalDescriptor(parseMedicine(g.composition, g.form ?? "tablet")) : null;
  let lostAt: string;
  if (r.confirmed === want) lostAt = "OK: confirmed";
  else if (!r.raw.toLowerCase().includes(brandFirst)) lostAt = "1. text extraction: brand word not in the OCR text at all";
  else if (!g.brandWords.includes(brandFirst)) lostAt = `2. brand-word picking: in text, but not chosen (chosen: ${g.brandWords.slice(0, 4).join(", ")})`;
  else if (!g.composition) lostAt = "3. composition: none read";
  else if (readDesc !== wantDesc) lostAt = `4. composition/strength/form mismatch: read "${readDesc}" vs brand's "${wantDesc}"`;
  else lostAt = "5. matching/ranking: brand word and composition right, but not offered";
  stage.set(lostAt.split(":")[0], (stage.get(lostAt.split(":")[0]) ?? 0) + 1);
  console.log(`${r.image.padEnd(42)} ${lostAt}`);
}
console.log("\nwhere confirmation is lost:", Object.fromEntries(stage));
