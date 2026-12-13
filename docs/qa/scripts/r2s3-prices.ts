// Stage 3, frozen prices-200: (1) the price status the app shows (official / checked / historical / unavailable) is
// the expected one; (2) the price shown equals the raw source row's price field (brands) - a transcription check, NOT
// a check that the price is current (no independent current source exists).
// npx tsx docs/qa/scripts/r2s3-prices.ts > docs/qa/evidence/R2S3-prices-200.txt
import { readFileSync, readdirSync } from "node:fs";
import { priceStatus } from "../../../src/lib/priceStatus";
import { toProduct, type ShardItem } from "../../../src/lib/shardTypes";
const F = JSON.parse(readFileSync("docs/qa/round2/validation-stage3/prices-200.json", "utf8")).cases as { stratum: string; id: string; name: string; source: string; raw_price_field: string | null; expected_status: string }[];
const items = new Map<string, ShardItem>();
for (const f of readdirSync("public/data/shards"))
  for (const g of Object.values(JSON.parse(readFileSync(`public/data/shards/${f}`, "utf8")).g) as [string, string, string, number, ShardItem[]][])
    for (const it of g[4]) items.set(it[0] as string, it);
const map: Record<string, string> = { "current-official": "official", verified: "checked", historical: "historical", unavailable: "unavailable" };
let st = 0, stn = 0, pr = 0, prn = 0, gone = 0; const bad: string[] = [];
for (const c of F) {
  const it = items.get(c.id);
  if (!it) { gone++; bad.push(`not in data now: ${c.name}`); continue; }
  const p = toProduct(it);
  stn++; if (priceStatus(p) === map[c.expected_status]) st++; else bad.push(`status ${c.name}: ${priceStatus(p)} vs expected ${c.expected_status}`);
  if (c.source !== "pmbi" && c.raw_price_field !== null && c.raw_price_field !== "") {
    prn++;
    if (Math.abs(Number(c.raw_price_field) - p.mrp) < 0.005) pr++; else bad.push(`price ${c.name}: shown ${p.mrp} vs raw ${c.raw_price_field}`);
  }
}
console.log(`price status correct: ${st}/${stn}`);
console.log(`price equals raw source row (brands/chains with a raw match): ${pr}/${prn}`);
console.log(`records no longer in the data: ${gone}`);
for (const b of bad) console.log("  " + b);
