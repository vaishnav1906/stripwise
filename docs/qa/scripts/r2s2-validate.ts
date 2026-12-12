// Stage 2 FINAL validation against the sets frozen at f22c167 (before any Stage 2 fix): prescription status (127)
// and release type (294). Checks the manifest first.
// npx tsx docs/qa/scripts/r2s2-validate.ts > docs/qa/evidence/R2S2-validate.txt
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { scheduleFor } from "../../../src/lib/schedules";

const V = "docs/qa/round2/validation-stage2";
const man = JSON.parse(readFileSync(`${V}/MANIFEST.sha256.json`, "utf8")) as Record<string, string>;
for (const [f, h] of Object.entries(man)) if (createHash("sha256").update(readFileSync(`${V}/${f}`)).digest("hex") !== h) throw new Error(`${f} changed since it was frozen`);
console.log("frozen Stage 2 sets: manifest verified");
const wilson = (k: number, n: number, z = 1.96) => {
  if (!n) return "n/a";
  const p = k / n, d = 1 + (z * z) / n, c = p + (z * z) / (2 * n), r = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return `${k}/${n} = ${(p * 100).toFixed(1)}% [${(((c - r) / d) * 100).toFixed(1)}, ${(((c + r) / d) * 100).toFixed(1)}]`;
};

// ---- prescription status
type S = { set: string; salt: string; form: string; expected: string; evidence: string };
const sc = JSON.parse(readFileSync(`${V}/schedules-official.json`, "utf8")).cases as S[];
const bySet = new Map<string, [number, number]>(); const sFail: string[] = [];
for (const c of sc) {
  const r = scheduleFor([c.salt.toLowerCase()], c.form as never);
  const got = r.kind === "scheduled" ? (r.variantOf ? "H-review" : r.schedule) : "not-H";
  const want = c.expected;
  // an official H entry may also be listed on a stricter schedule (H1, X): stricter is not an error for "H"
  const ok = got === want || (want === "H" && (got === "H1" || got === "X")) || (want === "not-H" && (r.kind === "unlisted" || (r.kind === "scheduled" && r.schedule === "G")));
  const t = bySet.get(c.set) ?? [0, 0]; t[0] += Number(ok); t[1]++; bySet.set(c.set, t);
  if (!ok) sFail.push(`${c.set} | ${c.salt} | expected ${want} got ${got} (${c.evidence})`);
}
let tot: [number, number] = [0, 0];
console.log("\nPRESCRIPTION STATUS (official CDSCO text):");
for (const [k, [a, n]] of bySet) { console.log(`  ${k.padEnd(20)} ${wilson(a, n)}`); tot = [tot[0] + a, tot[1] + n]; }
console.log(`  ${"all".padEnd(20)} ${wilson(...tot)}`);
sFail.forEach((l) => console.log("  FAIL " + l));

// ---- release type, against the rebuilt data
type R = { name: string; pack: string; expected: string; source?: string };
const rc = JSON.parse(readFileSync(`${V}/release-280.json`, "utf8")).cases as R[];
const where = new Map<string, string>();
for (const f of readdirSync("public/data/shards"))
  for (const g of Object.values(JSON.parse(readFileSync(`public/data/shards/${f}`, "utf8")).g) as [string, string, string, number, [string, number, string, string, string][]][])
    for (const it of g[4]) where.set(`${it[2]}|${it[4]}`, g[2]);
const rel = new Map<string, { n: number; ok: number; held: number }>(); const rFail: string[] = [];
for (const c of rc) {
  const got = where.get(`${c.name}|${c.pack}`);
  const t = rel.get(c.expected) ?? { n: 0, ok: 0, held: 0 }; t.n++;
  if (got === undefined) t.held++;
  else if (got === c.expected) t.ok++;
  else rFail.push(`${c.name} [${c.pack}] expected ${c.expected} got ${got}${c.source ? " (" + c.source + ")" : ""}`);
  rel.set(c.expected, t);
}
console.log("\nRELEASE TYPE (stated on the product's own label): correct of those compared; held back = not compared (not an error, a coverage cost)");
let all = { n: 0, ok: 0, held: 0 };
for (const [k, t] of rel) { console.log(`  ${k.padEnd(12)} ${wilson(t.ok, t.n - t.held)}  held back ${t.held}/${t.n}`); all = { n: all.n + t.n, ok: all.ok + t.ok, held: all.held + t.held }; }
console.log(`  ${"all".padEnd(12)} ${wilson(all.ok, all.n - all.held)}  held back ${all.held}/${all.n}; wrong release ${rFail.length}`);
rFail.forEach((l) => console.log("  WRONG " + l));
