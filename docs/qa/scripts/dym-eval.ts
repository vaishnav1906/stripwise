// "Did you mean" development evaluation: typos of real brand names, made with a fixed seed, run through the same
// shard reader the app uses (files read from public/data). Brands in the frozen search-safety set are excluded, so that
// set stays a held-out check. npx tsx docs/qa/scripts/dym-eval.ts [n=400]
import { readdirSync, readFileSync } from "node:fs";
import { createShardReader } from "../../../src/lib/shards";

const N = Number(process.argv[2] ?? 400);
let seed = 20261222;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const LETTERS = "abcdefghijklmnopqrstuvwxyz";

const frozen = JSON.parse(readFileSync("docs/qa/round2/validation-stage3/search-safety-100.json", "utf8")).typo as { target_brand: string }[];
const frozenWords = new Set(frozen.map((c) => c.target_brand.toLowerCase().split(/[^a-z0-9]+/)[0]));

// brand names: [name, id, shard, ...] in every name file
const names: string[] = [];
for (const f of readdirSync("public/data/names")) {
  if (f.startsWith("typo-")) continue;
  const j = JSON.parse(readFileSync(`public/data/names/${f}`, "utf8"));
  if (j.n) for (const e of j.n) names.push(e[0]);
}
const firstWord = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).find(Boolean) ?? "";
const byWord = new Map<string, string[]>();
for (const n of names) { const w = firstWord(n); if (!byWord.has(w)) byWord.set(w, []); byWord.get(w)!.push(n); }
const words = [...byWord.keys()].filter((w) => /^[a-z]{5,}$/.test(w) && !frozenWords.has(w)).sort();

type Kind = "sub" | "del" | "ins" | "swap" | "sub0" | "del0" | "ins0" | "swap01" | "two";
const make: Record<Kind, (w: string) => string> = {
  sub: (w) => { const i = 1 + Math.floor(rnd() * (w.length - 1)); return w.slice(0, i) + pick([...LETTERS].filter((c) => c !== w[i])) + w.slice(i + 1); },
  del: (w) => { const i = 1 + Math.floor(rnd() * (w.length - 1)); return w.slice(0, i) + w.slice(i + 1); },
  ins: (w) => { const i = 1 + Math.floor(rnd() * w.length); return w.slice(0, i) + pick([...LETTERS]) + w.slice(i); },
  swap: (w) => { const i = 1 + Math.floor(rnd() * (w.length - 2)); return w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2); },
  sub0: (w) => pick([...LETTERS].filter((c) => c !== w[0])) + w.slice(1),
  del0: (w) => w.slice(1),
  ins0: (w) => pick([...LETTERS]) + w,
  swap01: (w) => w[1] + w[0] + w.slice(2),
  two: (w) => make.sub(make.sub(w)),
};
const KINDS = Object.keys(make) as Kind[];

let bytes = 0, files = 0;
const reader0 = () => createShardReader(async (path) => { const t = readFileSync(path, "utf8"); bytes += t.length; files++; return JSON.parse(t); }, "public/data");
let reader = reader0();
const res: Record<string, { n: number; found: number; top1: number; sugg: number; skipped: number }> = {};
for (const k of KINDS) res[k] = { n: 0, found: 0, top1: 0, sugg: 0, skipped: 0 };
const cost = { n: 0, bytes: 0, files: 0 };
for (let i = 0; i < N; i++) {
  const w = pick(words);
  const target = pick(byWord.get(w)!);
  const rest = target.split(/\s+/).slice(1).join(" ");
  for (const k of KINDS) {
    if (k === "two" && w.length < 8) continue;
    const typo = make[k](w);
    if (byWord.has(typo) || typo.length < 4) { res[k].skipped++; continue; } // the typo is itself a brand word
    const q = `${typo} ${rest}`.trim();
    reader = reader0(); // a fresh reader per query: what one search on a fresh page would download
    const hits = await reader.nearNames(q, 10);
    cost.n++; cost.bytes += bytes; cost.files += files; bytes = 0; files = 0;
    const r = res[k]; r.n++; r.sugg += hits.length;
    const at = hits.findIndex((h) => firstWord(h.name) === w);
    if (at >= 0) r.found++; else if (process.env.SHOW === k) console.log("MISS", k, q, "target", target, "->", hits.slice(0, 4).map((h) => h.name).join(" | "));
    if (at === 0) r.top1++;
  }
}
console.log(`dev set: ${N} brand words drawn (seed fixed), ${words.length} eligible, frozen-set brands excluded`);
console.log("kind     n    target offered (top 10)   target first   avg suggestions");
for (const k of KINDS) {
  const r = res[k];
  const pc = (x: number) => (r.n ? ((100 * x) / r.n).toFixed(1) : "-");
  console.log(`${k.padEnd(7)} ${String(r.n).padStart(4)}   ${String(r.found).padStart(4)} = ${pc(r.found).padStart(5)}%          ${pc(r.top1).padStart(5)}%        ${(r.sugg / Math.max(r.n, 1)).toFixed(1)}   (skipped ${r.skipped})`);
}
console.log(`cost per typo search (fresh page, uncompressed): ${(cost.files / cost.n).toFixed(1)} files, ${(cost.bytes / cost.n / 1024).toFixed(0)} KB`);
// noise: made-up words that are no brand. How many names does "Did you mean" offer for them?
let noise = 0, noiseAny = 0;
for (let i = 0; i < 200; i++) {
  const len = 5 + Math.floor(rnd() * 5);
  let w = ""; for (let j = 0; j < len; j++) w += pick([..."aeiou"]) === "a" && j % 2 ? pick([..."aeiou"]) : pick([...LETTERS]);
  if (byWord.has(w)) continue;
  reader = reader0();
  const h = await reader.nearNames(w, 10); noise += h.length; noiseAny += h.length ? 1 : 0;
}
console.log(`made-up words: ${noiseAny}/200 get any suggestion; ${(noise / 200).toFixed(2)} suggestions on average`);
