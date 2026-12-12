// Round 2, Part 1: re-confirm each Round 1 failure (F-01..F-25) against the current code and data, one reproducer each.
// Read-only. Run: npx tsx docs/qa/scripts/r2-reverify.ts > docs/qa/evidence/R2-reverify-code.txt
import { readFileSync, readdirSync } from "node:fs";
import { parseMedicine } from "../../../src/lib/normalise";
import { canonicalDescriptor } from "../../../src/lib/canonical";
import { bannedRuleFor } from "../../../src/lib/banned";
import { scheduleFor } from "../../../src/lib/schedules";
import { loadBanned } from "../../../scripts/ingest/banned";

type Item = [string, number, string, string, string, number, string, number, number, string, string?];
const groups: { d: string; form: string; rel: string; items: Item[] }[] = [];
for (const f of readdirSync("public/data/shards"))
  for (const v of Object.values(JSON.parse(readFileSync(`public/data/shards/${f}`, "utf8")).g) as [string, string, string, number, Item[]][])
    groups.push({ d: v[0], form: v[1], rel: v[2], items: v[4] });
const find = (re: RegExp) => groups.filter((g) => g.items.some((i) => re.test(i[2])));
const out = (id: string, present: boolean, detail: string) => console.log(`${id}\t${present ? "STILL PRESENT" : "NOT REPRODUCED"}\t${detail}`);
const rules = loadBanned();
const sched = (salts: string[], form: string) => { const s = scheduleFor(salts, form as never); return s.kind === "scheduled" ? s.schedule : s.kind; };

const den = find(/^Denicol\b/)[0];
out("F-01", !!den && den.items.some((i) => /eye/i.test(i[2])), `Denicol group: ${den?.d} | ${den?.items.map((i) => i[2]).slice(0, 4).join(", ")}`);
const ros = find(/^Rosutor Gold/i)[0];
out("F-02", !!ros && ros.d.split(" | ")[0].split("; ").length === 2, `Rosutor Gold group: ${ros?.d}`);
const syr = parseMedicine("Ofloxacin 50 mg/5 ml + Ornidazole 125 mg/5 ml Syrup");
const inf = parseMedicine("Ofloxacin 200 mg + Ornidazole 500 mg Infusion");
const chl = parseMedicine("Chlorphenamine Maleate 4 mg/5 ml + Codeine Phosphate 10 mg/5 ml Syrup");
out("F-03", !bannedRuleFor(syr, rules) || !bannedRuleFor(inf, rules) || !bannedRuleFor(chl, rules), `syrup ban hit=${!!bannedRuleFor(syr, rules)} infusion hit=${!!bannedRuleFor(inf, rules)} chlorphenamine hit=${!!bannedRuleFor(chl, rules)}; live oflox+ornid infusion products=${groups.filter((g) => /^ofloxacin=.*; ornidazole=/.test(g.d) && g.form === "infusion").reduce((n, g) => n + g.items.length, 0)}`);
const hal = groups.filter((g) => /^haloperidol=[^;]+; trihexyphenidyl=/.test(g.d));
out("F-04", hal.length > 0 && !bannedRuleFor(parseMedicine("Haloperidol 5 mg + Trihexyphenidyl 2 mg Tablet"), rules), `haloperidol+trihexyphenidyl live products=${hal.reduce((n, g) => n + g.items.length, 0)}`);
out("F-05", sched(["loteprednol etabonate"], "drops") === "external-exempt" || sched(["amikacin"], "drops") === "external-exempt", `loteprednol drops=${sched(["loteprednol etabonate"], "drops")} amikacin drops=${sched(["amikacin"], "drops")}`);
out("F-06", sched(["hydroquinone"], "cream") !== "H", `hydroquinone cream=${sched(["hydroquinone"], "cream")}`);
const f07 = { "metoprolol succinate": sched(["metoprolol succinate"], "tablet"), "isosorbide mononitrate": sched(["isosorbide mononitrate"], "tablet"), monteiukast: sched(["monteiukast"], "tablet"), "mycophenolate sodium": sched(["mycophenolate sodium"], "tablet"), fluorouracil: sched(["fluorouracil"], "injection") };
out("F-07", Object.values(f07).some((v) => v === "unlisted"), JSON.stringify(f07));
const tsh = find(/^Telmispa H\b/)[0];
out("F-08", !!tsh && !tsh.d.includes(";"), `Telmispa H group: ${tsh?.d}`);
const dr = groups.flatMap((g) => g.items.filter((i) => /\bDR\b|delayed[\s-]?release/i.test(i[2]) && g.rel === "immediate"));
out("F-09", dr.length > 0, `products named DR/delayed-release grouped as immediate: ${dr.length} (e.g. ${dr.slice(0, 3).map((i) => i[2]).join(", ")})`);
const sol = groups.filter((g) => /^docetaxel=/.test(g.d) && g.items.some((i) => /solvent/i.test(i[2])));
const mero = groups.flatMap((g) => g.items).find((i) => /^Merocare 250/.test(i[2]));
out("F-10", sol.length > 0 || (!!mero && mero[5] >= 50), `solvent in docetaxel group=${sol.length}; Merocare 250 unitCount=${mero?.[5]} (${mero?.[4]})`);
const uq = JSON.parse(readFileSync("build-reports/quarantined-rows.json", "utf8")).filter((r: { reasons: string[] }) => r.reasons.length === 1 && r.reasons[0] === "UNVERIFIED_COMBINATION").length;
out("F-16", uq > 30000, `held back only as UNVERIFIED_COMBINATION: ${uq}`);
const big = new Set(groups.filter((g) => /=\d{5,}(?:\.\d+)? mg\b/.test(g.d)).map((g) => g.d));
const usal = groups.flatMap((g) => g.items.map((i) => ({ i, g }))).find((x) => /^Unipuff SF/i.test(x.i[2]));
out("F-17", big.size > 0, `descriptors with >=10000 mg: ${big.size}; Unipuff SF: ${usal?.g.d}`);
out("F-18", sched(["mupirocin"], "ointment") === "H", `mupirocin ointment=${sched(["mupirocin"], "ointment")} fusidic acid cream=${sched(["fusidic acid"], "cream")}`);
const cond = readFileSync("src/lib/conditions.ts", "utf8");
out("F-20", /take after food|use for a few days only|not in pregnancy/.test(cond), `instruction-like phrases in conditions.ts: ${["take after food", "use for a few days only", "not in pregnancy", "weekly or monthly"].filter((p) => cond.includes(p)).join(", ")}`);
const cmp = readFileSync("src/lib/compare.ts", "utf8");
out("F-22", /const per = round2\(ref\.unitPrice - p\.unitPrice\);[\s\S]{0,200}Math\.round\(\(per \/ ref\.unitPrice\)/.test(cmp), "percent computed from the rounded per-unit saving");
const dup = new Map<string, number>(); let noPrice = 0;
for (const g of groups) for (const i of g.items) { const k = `${g.d}|${i[2].toLowerCase()}|${i[4].toLowerCase()}|${i[7]}`; dup.set(k, (dup.get(k) ?? 0) + 1); if (!(i[7] > 0)) noPrice++; }
out("F-24", [...dup.values()].some((v) => v > 1) || noPrice > 0, `duplicate rows=${[...dup.values()].reduce((n, v) => n + Math.max(0, v - 1), 0)} no-price=${noPrice}`);
const src = readFileSync("src/lib/sources.ts", "utf8").match(/asOf:\s*"([^"]+)"/);
out("F-25", !!src && src[1] < "2024", `brand dataset asOf=${src?.[1]}`);
console.log(`(descriptor check) parse of "Ciprofloxacin 0.3% Ear Drops" -> ${canonicalDescriptor(parseMedicine("Ciprofloxacin 0.3% w/v Ear Drops"))} ; eye -> ${canonicalDescriptor(parseMedicine("Ciprofloxacin 0.3% w/v Eye Drops"))}`);
