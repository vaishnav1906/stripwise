import { readFileSync, readdirSync } from "node:fs";
import { compareGroup } from "C:/Users/Admin/Documents/stripwise/src/lib/compare";
import { toProduct, type ProductGroup, type ShardItem } from "C:/Users/Admin/Documents/stripwise/src/lib/shardTypes";
const ROOT = "C:/Users/Admin/Documents/stripwise";
let seed = 4242; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const groups: ProductGroup[] = [];
for (const f of readdirSync(`${ROOT}/public/data/shards`)) for (const [key, v] of Object.entries(JSON.parse(readFileSync(`${ROOT}/public/data/shards/${f}`, "utf8")).g) as [string, [string, never, never, number, ShardItem[]]][]) if (v[4].length > 1) groups.push({ key, descriptor: v[0], form: v[1], release: v[2], nti: v[3] === 1, products: v[4].map(toProduct) });
const b = { n: 0, pctOff1: 0, pctOff5: 0, pctOff10: 0, monthOff1: 0, sameShownButDifferent: 0, signFlip: 0 }; const worst: string[] = [];
for (let k = 0; k < 500; k++) {
  const g = groups[Math.floor(rnd() * groups.length)]; const ref = g.products[Math.floor(rnd() * g.products.length)]; const perDay = [1, 2, 3][Math.floor(rnd() * 3)];
  for (const a of [...compareGroup(g, ref.id, { perDay }).tier2, ...compareGroup(g, ref.id, { perDay }).tier3.janAushadhi]) {
    if (!a.comparable) continue; b.n++;
    const refU = ref.mrp / ref.unitCount, altU = a.product.mrp / a.product.unitCount, per = refU - altU;
    const pct = (per / refU) * 100, month = per * perDay * 30;
    const dp = Math.abs((a.savingPercent ?? 0) - pct), dm = Math.abs((a.savingPerMonth ?? 0) - month);
    if (dp > 1) b.pctOff1++; if (dp > 5) b.pctOff5++; if (dp > 10) b.pctOff10++; if (dm > 1) b.monthOff1++;
    if (a.savingPerUnit === 0 && Math.abs(per) >= 0.001) b.sameShownButDifferent++;
    if (Math.sign(a.savingPerUnit ?? 0) !== Math.sign(Math.round(per * 1e6) / 1e6) && a.savingPerUnit !== 0) b.signFlip++;
    if (dp > 10 && worst.length < 8) worst.push(`${ref.name} (₹${refU.toFixed(4)}/u) vs ${a.product.name} (₹${altU.toFixed(4)}/u): app ${a.savingPercent}% , exact ${pct.toFixed(1)}%`);
  }
}
console.log(JSON.stringify(b, null, 1)); console.log(worst.join("\n"));
