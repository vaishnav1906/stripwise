// QA B4: search & identification against an independent list of real brand names (ground-truth datasets).
// For 500 sampled products: exact name, brand word only, one-letter deletion typo, adjacent swap typo, lowercase
// no-spaces. Uses the app's own search code paths (brand name index + generic search + similar-names fallback), as the
// Search page does. "Misleading" = the FIRST result is a different composition from the intended product.
import { readFileSync, writeFileSync } from "node:fs";
import { createShardReader } from "C:/Users/Admin/Documents/stripwise/src/lib/shards";
import { data } from "C:/Users/Admin/Documents/stripwise/src/lib/data";
const ROOT = "C:/Users/Admin/Documents/stripwise"; const Q = process.argv[2];
const r = createShardReader(async (p) => JSON.parse(readFileSync(`${ROOT}/public/data${p.replace(/^\/data/, "")}`, "utf8")));
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
let seed = 12345; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const gt = [...JSON.parse(readFileSync(`${Q}/ground-truth/gt-dmedhi.json`, "utf8")).map((x: { name: string; composition: string }) => ({ name: x.name, comp: x.composition })),
  ...JSON.parse(readFileSync(`${Q}/ground-truth/gt-ashraf.json`, "utf8")).map((x: { product_name: string; salt_composition: string }) => ({ name: x.product_name, comp: x.salt_composition }))].filter((x) => x.name && x.comp);
const sample: typeof gt = []; const used = new Set<string>();
while (sample.length < 500) { const x = gt[Math.floor(rnd() * gt.length)]; if (!used.has(norm(x.name))) { used.add(norm(x.name)); sample.push(x); } }

async function search(q: string) {
  const hits = await r.searchNames(q, 40);
  const first = q.split(/\s+/)[0].replace(/[^a-z0-9]/gi, "");
  if (hits.length === 0 && data.search.search(q).length === 0 && /\s/.test(q) && first.length >= 3) return { hits: await r.searchNames(first, 40), close: true };
  return { hits, close: false };
}
const compOf = async (h: { id: string; shard: string }) => (await r.product(h.id, h.shard))?.group.descriptor ?? "";
const typoDel = (w: string) => (w.length < 5 ? w : w.slice(0, 2) + w.slice(3));
const typoSwap = (w: string) => (w.length < 5 ? w : w.slice(0, 2) + w[3] + w[2] + w.slice(4));

(async () => {
type Row = { name: string; inData: boolean; exact: boolean; exactRank: number; brand: boolean; typoDel: string; typoSwap: string; nospace: boolean; misleadingTypo: string };
const rows: Row[] = [];
for (const x of sample) {
  const target = norm(x.name);
  const ex = await search(x.name);
  const idx = ex.hits.findIndex((h) => norm(h.name) === target);
  // is the product in StripWise's data at all? (exact name in the name index)
  const inData = idx >= 0 || (await r.searchNames(x.name.split(" ")[0], 400)).some((h) => norm(h.name) === target);
  const word = x.name.split(/\s+/)[0];
  const br = await search(word);
  const brand = br.hits.some((h) => norm(h.name) === target) || br.hits.length >= 40; // 40 = list capped (brand has many products)
  const evalTypo = async (q: string) => {
    if (q === word) return { label: "n/a", mis: "" };
    const t = await search(q + x.name.slice(word.length));
    if (t.hits.some((h) => norm(h.name) === target)) return { label: "found", mis: "" };
    if (t.hits.length === 0) return { label: "nothing (lookup page)", mis: "" };
    // misleading if the first result's composition differs from the intended product's
    const intended = idx >= 0 ? await compOf(ex.hits[idx]) : "";
    const top = await compOf(t.hits[0]);
    return { label: "other products", mis: intended && top !== intended ? `${q}... -> ${t.hits[0].name}` : "" };
  };
  const d = await evalTypo(typoDel(word)); const s = await evalTypo(typoSwap(word));
  const ns = await search(norm(x.name));
  rows.push({ name: x.name, inData, exact: idx >= 0, exactRank: idx, brand, typoDel: d.label, typoSwap: s.label, nospace: ns.hits.some((h) => norm(h.name) === target), misleadingTypo: d.mis || s.mis });
}
const inData = rows.filter((x) => x.inData);
const pct = (k: number, n: number) => `${k}/${n} (${n ? ((100 * k) / n).toFixed(1) : "-"}%)`;
const count = (f: (x: Row) => boolean, src = inData) => src.filter(f).length;
const summary = {
  sampled: rows.length, present_in_stripwise_data: pct(inData.length, rows.length),
  exact_name_found: pct(count((x) => x.exact), inData.length), exact_name_ranked_first: pct(count((x) => x.exactRank === 0), inData.length),
  brand_word_finds_it: pct(count((x) => x.brand), inData.length), no_spaces_lowercase_finds_it: pct(count((x) => x.nospace), inData.length),
  typo_deletion: { found: count((x) => x.typoDel === "found"), nothing: count((x) => x.typoDel.startsWith("nothing")), other: count((x) => x.typoDel === "other products"), na: count((x) => x.typoDel === "n/a") },
  typo_swap: { found: count((x) => x.typoSwap === "found"), nothing: count((x) => x.typoSwap.startsWith("nothing")), other: count((x) => x.typoSwap === "other products"), na: count((x) => x.typoSwap === "n/a") },
  typo_first_result_is_a_different_composition: count((x) => !!x.misleadingTypo),
};
writeFileSync(`${Q}/evidence/B4-search.json`, JSON.stringify({ summary, rows }, null, 1));
console.log(JSON.stringify(summary, null, 1));
console.log("not ranked first (exact name):", inData.filter((x) => x.exact && x.exactRank > 0).slice(0, 8).map((x) => `${x.name} @${x.exactRank}`).join(" | "));
console.log("misleading typo examples:", inData.filter((x) => x.misleadingTypo).slice(0, 10).map((x) => x.misleadingTypo).join(" | "));
console.log("absent from data (sample):", rows.filter((x) => !x.inData).slice(0, 10).map((x) => x.name).join(" | "));

})();
