// QA B6: price calculations, recomputed independently from the raw live data.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { compareGroup } from "C:/Users/Admin/Documents/stripwise/src/lib/compare";
import { savings } from "C:/Users/Admin/Documents/stripwise/src/lib/money";
import { toProduct, type ProductGroup, type ShardItem } from "C:/Users/Admin/Documents/stripwise/src/lib/shardTypes";
const ROOT = "C:/Users/Admin/Documents/stripwise"; const OUT = process.argv[2];
let seed = 4242; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);

// independent pack parser: "strip of 15 tablets" -> 15 tablet ; "bottle of 100 ml Syrup" -> 100 ml ; "vial of 2 ml" -> ...
function packOf(s: string): { n: number; unit: string } | null {
  const t = s.toLowerCase();
  let m = t.match(/(\d+(?:\.\d+)?)\s*(tablets?|capsules?|caps?|tabs?|softgels?|lozenges?|sachets?|strips?|pessar\w*|suppositor\w*)\b/);
  if (m) return { n: Number(m[1]), unit: /cap|softgel/.test(m[2]) ? "capsule" : /sachet/.test(m[2]) ? "sachet" : "tablet" };
  m = t.match(/(\d+(?:\.\d+)?)\s*(ml|l)\b/); if (m) return { n: Number(m[1]) * (m[2] === "l" ? 1000 : 1), unit: "ml" };
  m = t.match(/(\d+(?:\.\d+)?)\s*(gm|g|kg)\b/); if (m) return { n: Number(m[1]) * (m[2] === "kg" ? 1000 : 1), unit: "g" };
  return null;
}
const groups: { key: string; g: ProductGroup; raw: ShardItem[] }[] = [];
for (const f of readdirSync(`${ROOT}/public/data/shards`)) {
  for (const [key, v] of Object.entries(JSON.parse(readFileSync(`${ROOT}/public/data/shards/${f}`, "utf8")).g) as [string, [string, never, never, number, ShardItem[]]][]) {
    groups.push({ key, raw: v[4], g: { key, descriptor: v[0], form: v[1], release: v[2], nti: v[3] === 1, products: v[4].map(toProduct) } });
  }
}
// 1. pack sizes
let items = 0, packChecked = 0, packAgree = 0, noPrice = 0; const packBad: string[] = [];
for (const { raw } of groups) for (const it of raw) {
  items++; if (!(it[7] > 0)) noPrice++;
  const p = packOf(it[4]); if (!p) continue;
  if (p.unit !== it[6] && !(p.unit === "tablet" && it[6] === "capsule")) continue; // unit families differ: skip, not comparable here
  packChecked++;
  if (Math.abs(p.n - it[5]) < 1e-9) packAgree++; else if (packBad.length < 40) packBad.push(`${it[2]} | "${it[4]}" -> app ${it[5]} ${it[6]}, independent ${p.n} ${p.unit}`);
}
// 2. 500 random comparisons recomputed
let cmpChecked = 0, cmpAgree = 0; const cmpBad: string[] = [];
const multi = groups.filter((x) => x.g.products.length > 1);
for (let k = 0; k < 500; k++) {
  const { g } = multi[Math.floor(rnd() * multi.length)];
  const ref = g.products[Math.floor(rnd() * g.products.length)];
  const perDay = [1, 2, 3][Math.floor(rnd() * 3)];
  const c = compareGroup(g, ref.id, { perDay });
  for (const a of [...c.tier2, ...c.tier3.janAushadhi, ...c.tier3.chains]) {
    cmpChecked++;
    const p = a.product;
    const refU = ref.mrp > 0 && ref.unitCount > 0 ? ref.mrp / ref.unitCount : null;
    const altU = p.mrp > 0 && p.unitCount > 0 ? p.mrp / p.unitCount : null;
    const comparable = refU !== null && altU !== null && ref.unitType === p.unitType;
    let ok = comparable === a.comparable;
    if (comparable && ok) {
      const per = refU! - altU!;
      ok = Math.abs((a.savingPerUnit ?? NaN) - per) < 0.005 + 1e-9 && a.savingPercent === Math.round((per / refU!) * 100) && Math.abs((a.savingPerMonth ?? NaN) - per * perDay * 30) < 0.01 + 1e-9;
    }
    if (ok) cmpAgree++; else if (cmpBad.length < 20) cmpBad.push(`${ref.name} vs ${p.name}: app ${JSON.stringify([a.comparable, a.savingPerUnit, a.savingPercent, a.savingPerMonth])}`);
  }
  // the badge goes to the biggest per-unit saving, and never on NTI/modified-release groups
  const best = [...c.tier2, ...c.tier3.janAushadhi, ...c.tier3.chains].filter((a) => a.comparable && (a.savingPerUnit ?? 0) > 0).sort((a, b) => (b.savingPerUnit ?? 0) - (a.savingPerUnit ?? 0))[0];
  const expectBadge = g.nti || g.release !== "immediate" ? null : best?.product.id ?? null;
  if (c.bestSavingId !== expectBadge) cmpBad.push(`BADGE ${g.descriptor}: app ${c.bestSavingId} expected ${expectBadge}`);
}
// 3. calculator (Check page) 500 random inputs
let calcAgree = 0; const calcBad: string[] = [];
for (let k = 0; k < 500; k++) {
  const yourPrice = Math.round(rnd() * 50000) / 100, yourQty = 1 + Math.floor(rnd() * 60), official = Math.round(rnd() * 2000) / 100 + 0.01, perDay = [null, 1, 2, 3][Math.floor(rnd() * 4)];
  const s = savings({ yourPrice, yourQty, officialPerUnit: official, perDay });
  const yu = yourPrice / yourQty, diff = yu - official;
  let ok: boolean;
  if (!(yourPrice > 0)) ok = s === null;
  else if (diff <= 0.0001) ok = s?.kind === "none";
  else ok = s?.kind === "saving" && Math.abs(s.perUnit - diff) < 1e-9 && s.percent === Math.round((diff / yu) * 100) && (perDay ? Math.abs((s.perMonth ?? NaN) - Math.round(diff * perDay * 30 * 100) / 100) < 1e-9 : s.perMonth === null);
  if (ok) calcAgree++; else calcBad.push(JSON.stringify({ yourPrice, yourQty, official, perDay, s }));
}
// 4. suspicious price spreads inside a group (same unit): max/min per-unit price
const spreads: { d: string; ratio: number; lo: string; hi: string }[] = [];
for (const { g } of multi) {
  const ps = g.products.filter((p) => p.unitPrice && p.unitPrice > 0);
  for (const unit of new Set(ps.map((p) => p.unitType))) {
    const u = ps.filter((p) => p.unitType === unit).sort((a, b) => a.unitPrice! - b.unitPrice!);
    if (u.length < 2) continue;
    const ratio = u[u.length - 1].unitPrice! / u[0].unitPrice!;
    if (ratio >= 20) spreads.push({ d: g.descriptor, ratio: Math.round(ratio), lo: `${u[0].name} ₹${u[0].mrp}/${u[0].unitSize}`, hi: `${u[u.length - 1].name} ₹${u[u.length - 1].mrp}/${u[u.length - 1].unitSize}` });
  }
}
const summary = { products: items, without_price: noPrice, pack_checked: packChecked, pack_agree: packAgree, comparisons_checked: cmpChecked, comparisons_agree: cmpAgree, calculator_checked: 500, calculator_agree: calcAgree, groups_with_20x_spread: spreads.length };
writeFileSync(OUT, JSON.stringify({ summary, packBad, cmpBad, calcBad, spreads: spreads.sort((a, b) => b.ratio - a.ratio) }, null, 1));
console.log(JSON.stringify(summary, null, 1));
console.log("pack disagreements:", packBad.slice(0, 12).join("\n  "));
console.log("comparison disagreements:", cmpBad.slice(0, 8).join("\n  "));
console.log("largest spreads:", spreads.sort((a, b) => b.ratio - a.ratio).slice(0, 10).map((s) => `${s.ratio}x ${s.d.slice(0, 45)} | ${s.lo} vs ${s.hi}`).join("\n  "));
