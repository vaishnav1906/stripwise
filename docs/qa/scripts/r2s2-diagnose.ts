// Stage 2 planning: read-only diagnosis of P1 root causes on the current release data.
import { readFileSync, readdirSync } from "node:fs";
import { scheduleFor, keys } from "../../../src/lib/schedules";
const groups: { d: string; form: string; rel: string; items: any[] }[] = [];
for (const f of readdirSync("public/data/shards")) for (const v of Object.values(JSON.parse(readFileSync(`public/data/shards/${f}`, "utf8")).g) as any[]) groups.push({ d: v[0], form: v[1], rel: v[2], items: v[4] });
const salts = (d: string) => d.split(" | ")[0].split("; ").map((c) => c.split("=")[0]);
// F-07: all unlisted single-ingredient ORAL groups, ranked by product count
const unl = new Map<string, number>();
for (const g of groups) if (["tablet", "capsule"].includes(g.form)) { const s = scheduleFor(salts(g.d), g.form as never); if (s.kind === "unlisted") for (const x of salts(g.d)) unl.set(x, (unl.get(x) ?? 0) + g.items.length); }
console.log("F-07 montelukast-family salts in data:", [...new Set(groups.flatMap((g) => salts(g.d)).filter((s) => /montel|monteiu|metoprolol|isosorbide|mycophen|fluorouracil/.test(s)))]);
for (const s of ["montelukast", "montelukast sodium", "metoprolol succinate", "isosorbide mononitrate", "mycophenolate sodium", "fluorouracil"]) console.log("  scheduleFor", s, JSON.stringify(scheduleFor([s], "tablet")));
console.log("  keys with 'montel':", [...keys.keys()].filter((k) => k.includes("montel")));
console.log("F-07 top unlisted oral salts by products:", [...unl].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([s, n]) => `${s}(${n})`).join(", "));
// F-09: DR-named products in immediate groups
const dr = groups.flatMap((g) => g.items.filter((i: any) => /\bDR\b|delayed[\s-]?release|\(dr\)|enteric|gastro[\s-]?resist|\bEC\b/i.test(i[2]) && g.rel === "immediate").map((i: any) => `${i[2]} {${g.d.slice(0, 40)}}`));
console.log(`F-09 DR/EC/gastro-resistant-named products in IMMEDIATE groups: ${dr.length}; sample:`, dr.slice(0, 12));
// F-24 duplicates and no price
const seen = new Map<string, number>(); let noPrice = 0;
for (const g of groups) for (const i of g.items) { const k = `${g.d}|${i[2].toLowerCase()}|${i[4].toLowerCase()}|${i[7]}`; seen.set(k, (seen.get(k) ?? 0) + 1); if (!(i[7] > 0)) noPrice++; }
console.log("F-24 exact duplicate rows:", [...seen.values()].reduce((n, v) => n + v - 1, 0), "no-price rows:", noPrice);
// F-07 audit: for every unlisted salt (oral forms, >=5 products), is its first word in any official schedule entry?
const raw = JSON.parse(readFileSync("src/data/schedule-names.json", "utf8")) as Record<string, string[]>;
const entries = ["X", "H1", "H", "G"].flatMap((s) => (raw[s] ?? []).map((n) => ({ s, n, l: n.toLowerCase() })));
const hits: string[] = [];
for (const [salt, n] of [...unl].sort((a, b) => b[1] - a[1])) {
  if (n < 5) continue;
  const w = salt.split(" ")[0].replace(/^\d+-/, "");
  if (w.length < 5) continue;
  const m = entries.filter((e) => e.l.includes(w.slice(0, Math.max(6, w.length - 2))));
  if (m.length) hits.push(`${salt} (${n} products) ~ ${m.map((e) => `${e.s}: "${e.n}"`).join(" | ")}`);
}
console.log(`\nF-07 audit: unlisted oral salts whose name appears in an official entry: ${hits.length}`);
hits.forEach((h) => console.log("  " + h));
