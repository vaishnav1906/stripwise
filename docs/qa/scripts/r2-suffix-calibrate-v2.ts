// Round 2, F-02 calibration v2 (development half only). The marker rule only changes rows the old check CONFIRMED
// from the strengths in their name, so measure each marker word on exactly those rows: how often is a confirmed
// two-ingredient row with that word really a three-or-more-ingredient medicine in the independent data?
// npx tsx docs/qa/scripts/r2-suffix-calibrate-v2.ts <gt dir> > docs/qa/evidence/R2-suffix-calibration-v2.txt
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { COMBINATION_MARKERS, corroborate } from "../../../scripts/ingest/corroborate";
import { parseCsv } from "../../../scripts/csv";
import { parseMedicine } from "../../../src/lib/normalise";

const GT = process.argv[2];
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const dev = (n: string) => BigInt("0x" + createHash("sha256").update(norm(n)).digest("hex")) % 2n === 0n;
const gt = new Map<string, string>();
for (const [file, nc, cc] of [["gt-dmedhi.json", "name", "composition"], ["gt-ashraf.json", "product_name", "salt_composition"]]) {
  for (const r of JSON.parse(readFileSync(`${GT}/${file}`, "utf8")) as Record<string, string>[]) {
    const n = r[nc], c = r[cc];
    if (n && c && c.includes("(") && dev(n) && !gt.has(norm(n))) gt.set(norm(n), c);
  }
}
const table = parseCsv(readFileSync("data/raw/indian_brands_catalog.csv", "utf8"));
const h = table[0];
const col = (name: string) => h.indexOf(name);
const [iName, iC1, iC2, iType] = [col("name"), col("short_composition1"), col("short_composition2"), col("type")];
const stat = new Map<string, { n: number; trunc: number; ex: string[] }>();
let base = { n: 0, trunc: 0 };
for (const r of table.slice(1)) {
  const name = r[iName], c1 = r[iC1]?.trim(), c2 = r[iC2]?.trim();
  if (!c1 || !c2) continue;
  const g = gt.get(norm(name));
  if (!g) continue;
  const words = name.toLowerCase().split(/[^a-z]+/).slice(1);
  const marks = words.filter((w) => COMBINATION_MARKERS.has(w));
  // the old verdict: the same name with the marker words taken out
  const plain = marks.length ? name.split(/(\s+|-)/).filter((w) => !COMBINATION_MARKERS.has(w.toLowerCase())).join("") : name;
  const old = corroborate(plain, parseMedicine(`${c1} + ${c2}`, (r[iType] || undefined) as never));
  if (old !== "confirmed") continue;
  const truncated = g.split(/\s*\+\s*/).length > 2;
  base.n++; if (truncated) base.trunc++;
  for (const m of new Set(marks)) {
    const s = stat.get(m) ?? { n: 0, trunc: 0, ex: [] };
    s.n++; if (truncated) { s.trunc++; if (s.ex.length < 2) s.ex.push(`${name} -> ${g.slice(0, 70)}`); } else if (s.ex.length < 3) s.ex.push(`(correct) ${name}`);
    stat.set(m, s);
  }
}
console.log(`dev half: two-ingredient rows the old check CONFIRMED: ${base.n}; really 3+ ingredients: ${base.trunc}`);
console.log("marker | confirmed rows with it | really 3+ | rate");
for (const [m, s] of [...stat].sort((a, b) => b[1].trunc - a[1].trunc || b[1].n - a[1].n)) console.log(`${m.padEnd(12)} ${String(s.n).padStart(5)} ${String(s.trunc).padStart(5)}  ${((s.trunc / s.n) * 100).toFixed(0).padStart(3)}%   ${s.ex.join(" | ")}`);
