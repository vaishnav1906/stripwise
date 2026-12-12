// Round 2 FINAL validation of the P0 fixes against the sets frozen BEFORE any fix (docs/qa/round2/validation,
// commit f76be5a). Checks the SHA-256 manifest first, so an edited set is refused.
// npx tsx docs/qa/scripts/r2-validate-p0.ts > docs/qa/evidence/R2-validate-p0.txt
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { banFor, loadBanned } from "../../../scripts/ingest/banned";
import { parseMedicine } from "../../../src/lib/normalise";
import { scheduleFor } from "../../../src/lib/schedules";

const V = "docs/qa/round2/validation";
const manifest = JSON.parse(readFileSync(`${V}/MANIFEST.sha256.json`, "utf8")) as Record<string, string>;
for (const [f, h] of Object.entries(manifest)) {
  if (f === "MANIFEST.sha256.json") continue; // the manifest listed an earlier copy of itself
  const got = createHash("sha256").update(readFileSync(`${V}/${f}`)).digest("hex");
  if (got !== h) throw new Error(`${f} changed since it was frozen`);
}
console.log("frozen sets: manifest verified");
const wilson = (k: number, n: number, z = 1.96) => {
  if (n === 0) return "n/a";
  const p = k / n, d = 1 + (z * z) / n, c = p + (z * z) / (2 * n), r = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return `${k}/${n} = ${(p * 100).toFixed(1)}% [${(((c - r) / d) * 100).toFixed(1)}, ${(((c + r) / d) * 100).toFixed(1)}]`;
};

// ---- banned variations
const rules = loadBanned();
type BCase = { notification: string; variant: string; input: string; form: string; expected: "BANNED" | "NOT_BANNED" };
const bcases = JSON.parse(readFileSync(`${V}/banned-variations.json`, "utf8")).cases as BCase[];
let bp = 0, bpOk = 0, bpReview = 0, bn = 0, bnOk = 0;
const bFail: string[] = [];
for (const c of bcases) {
  const m = banFor(parseMedicine(`${c.input} ${c.form}`), rules);
  if (c.expected === "BANNED") {
    bp++;
    if (m?.kind === "banned") bpOk++;
    else {
      if (m?.kind === "review") bpReview++;
      bFail.push(`MISS  ${c.notification} | ${c.variant} | ${c.input} [${c.form}] -> ${m ? m.kind + " " + m.rule.notification : "no match"}`);
    }
  } else {
    bn++;
    if (!m) bnOk++;
    else bFail.push(`FALSE POSITIVE ${c.input} [${c.form}] -> ${m.kind} ${m.rule.notification}`);
  }
}
console.log(`\nBANNED VARIATIONS: detection ${wilson(bpOk, bp)} (${bpReview} more withheld as 'review'); controls correctly not banned ${wilson(bnOk, bn)}`);
bFail.forEach((l) => console.log("  " + l));

// ---- Schedule H Note 2
type NCase = { product: string; route: string; salts: string[]; form: string };
const ncases = JSON.parse(readFileSync(`${V}/note2-120.json`, "utf8")).cases as NCase[];
let nOk = 0;
const nFail: string[] = [];
for (const c of ncases) {
  const r = scheduleFor(c.salts, c.form as never);
  if (r.kind === "scheduled") nOk++;
  else nFail.push(`${c.product} [${c.route}] ${c.salts.join("+")} -> ${r.kind}`);
}
console.log(`\nNOTE 2 (eye/ear/nose with antibiotic or steroid must be prescription-only): ${wilson(nOk, ncases.length)}`);
nFail.forEach((l) => console.log("  " + l));

// ---- route pairs, against the rebuilt data
type RCase = { a: string; a_pack: string; b: string; b_pack: string; expected: "EQ" | "NEQ"; kind: string };
const rcases = JSON.parse(readFileSync(`${V}/route-250.json`, "utf8")).cases as RCase[];
const where = new Map<string, string>();
for (const f of readdirSync("public/data/shards"))
  for (const [key, g] of Object.entries(JSON.parse(readFileSync(`public/data/shards/${f}`, "utf8")).g) as [string, [string, string, string, number, [string, number, string, string, string][]]][])
    for (const it of g[4]) where.set(`${it[2]}|${it[4]}`, key);
const tally = new Map<string, { n: number; ok: number; heldBack: number }>();
const rFail: string[] = [];
for (const c of rcases) {
  const ga = where.get(`${c.a}|${c.a_pack}`), gb = where.get(`${c.b}|${c.b_pack}`);
  const t = tally.get(c.kind) ?? { n: 0, ok: 0, heldBack: 0 };
  t.n++;
  if (!ga || !gb) {
    t.heldBack++;
    if (c.expected === "NEQ") t.ok++; // never offered as equal
  } else if ((ga === gb) === (c.expected === "EQ")) t.ok++;
  else rFail.push(`${c.kind} | expected ${c.expected}: ${c.a} vs ${c.b}`);
  tally.set(c.kind, t);
}
console.log("\nROUTE PAIRS (NEQ passes when the pair is never shown as the same medicine; EQ needs both still grouped together):");
for (const [k, t] of tally) console.log(`  ${k.padEnd(56)} ${wilson(t.ok, t.n)}  (one or both held back: ${t.heldBack})`);
rFail.forEach((l) => console.log("  FAIL " + l));
