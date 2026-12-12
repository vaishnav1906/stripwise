// Round 2 dev aid: which products in the CURRENT live data the new banned matcher flags, by rule, with examples.
// npx tsx docs/qa/scripts/r2-ban-impact.ts > docs/qa/evidence/R2-ban-impact.txt
import { readFileSync, readdirSync } from "node:fs";
import { banFor } from "../../../src/lib/banned";
import { loadBanned } from "../../../scripts/ingest/banned";
import type { Parsed, Strength } from "../../../src/lib/types";

/** "10 mg/ml" -> {value 10, unit mg, per 1 ml}; "0.3 % w/v" -> {0.3, "% w/v"} */
function strengthOf(s: string): Strength | undefined {
  const m = s.match(/^([\d.]+) (.+?)(?:\/(.+))?$/);
  if (!m) return undefined;
  return m[3] ? { value: Number(m[1]), unit: m[2], per: { value: 1, unit: m[3] } } : { value: Number(m[1]), unit: m[2] };
}
export function parsedFromDescriptor(d: string): Parsed {
  const [comps, form, release, route] = d.split(" | ");
  return {
    ...(route ? { route: route as Parsed["route"] } : {}),
    components: comps.split("; ").map((c) => {
      const [salt, st] = c.split("=");
      return { salt, strength: st && !st.startsWith("TOTAL") ? strengthOf(st) : undefined };
    }),
    form: form as Parsed["form"],
    release: release as Parsed["release"],
  };
}

const rules = loadBanned();
const byRule = new Map<string, { kind: string; n: number; groups: number; ex: string[] }>();
for (const f of readdirSync("public/data/shards")) {
  for (const [, v] of Object.entries(JSON.parse(readFileSync(`public/data/shards/${f}`, "utf8")).g) as [string, [string, string, string, number, [string, number, string][], string?]][]) {
    const m = banFor(parsedFromDescriptor(v[0]), rules);
    if (!m) continue;
    const k = `${m.kind.padEnd(6)} ${m.rule.notification} ${m.rule.label ? "[category] " + m.rule.label.slice(0, 70) : m.rule.salts.map((s) => s[0]).join(" + ")}`;
    const e = byRule.get(k) ?? { kind: m.kind, n: 0, groups: 0, ex: [] };
    e.n += v[4].length; e.groups++;
    if (e.ex.length < 3) e.ex.push(`${v[4][0][2]} {${v[0].slice(0, 70)}}`);
    byRule.set(k, e);
  }
}
const rows = [...byRule.entries()].sort((a, b) => b[1].n - a[1].n);
for (const kind of ["banned", "review"]) {
  const rs = rows.filter(([, e]) => e.kind === kind);
  console.log(`\n=== ${kind.toUpperCase()}: ${rs.reduce((n, [, e]) => n + e.n, 0)} live products in ${rs.reduce((n, [, e]) => n + e.groups, 0)} groups`);
  for (const [k, e] of rs) console.log(`${String(e.n).padStart(5)} products ${String(e.groups).padStart(4)} groups | ${k}\n        e.g. ${e.ex.join("\n             ")}`);
}
