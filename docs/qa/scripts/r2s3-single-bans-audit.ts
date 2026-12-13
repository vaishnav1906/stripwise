// Stage 3 regulatory review: every product in PRODUCTION data (2e9399c) that a single-drug rule now holds back (or
// marks for review), with the rule, its official entry and a mechanical confidence rating. Nothing is released.
// npx tsx docs/qa/scripts/r2s3-single-bans-audit.ts
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { banFor } from "../../../src/lib/banned";
import { loadBanned } from "../../../scripts/ingest/banned";
import { parseMedicine } from "../../../src/lib/normalise";

const cfg = JSON.parse(readFileSync("data/curated/banned-singles.json", "utf8")).rules as { entry: string; salts: string[]; kind: string; forms: string[] | null; release?: string; above_mg?: number }[];
const singles = loadBanned().filter((r) => r.salts.length === 1);
const ruleNo = (r: (typeof singles)[number]) => singles.indexOf(r) + 1; // same order as banned-singles.json
const files = execSync("git ls-tree --name-only 2e9399c public/data/shards/").toString().trim().split("\n");
// strengths outside what is usually marketed (from the drug's usual unit doses): a sign the source row may be wrong
const TYPICAL: Record<string, number[]> = { rofecoxib: [12.5, 25, 50], valdecoxib: [10, 20, 40], cisapride: [5, 10, 20], rosiglitazone: [1, 2, 4, 8], nimesulide: [50, 100, 200], gatifloxacin: [200, 400], tegaserod: [2, 6], rimonabant: [20], astemizole: [10], terfenadine: [60, 120], fenfluramine: [20] };
const rows: string[][] = [];
const q = (s: string | number) => `"${String(s).replace(/"/g, '""')}"`;
for (const f of files) {
  const j = JSON.parse(execSync(`git show 2e9399c:${f}`, { maxBuffer: 1 << 28 }).toString());
  for (const g of Object.values(j.g) as [string, string, string, number, unknown[][]][]) {
    const [desc, form, release] = g;
    const parts = desc.split(" | ");
    const comps = parts[0].split("; ").map((x) => x.split("="));
    const route = parts[3] ?? "";
    const text = comps.map(([s, st]) => `${s} ${st ?? ""}`).join(" + ") + (release === "sustained" ? " SR" : release === "dispersible" ? " dispersible" : release === "dissolving" ? " mouth dissolving" : release === "delayed" ? " DR" : "");
    const m = banFor(parseMedicine(text, form as never), singles, route || null);
    if (!m) continue;
    const no = ruleNo(m.rule);
    const c = cfg[no - 1];
    const drug = c.salts[0];
    const st = comps.find(([s]) => s.includes(drug.split(" ")[0]))?.[1] ?? "";
    const mg = Number((st.match(/^([\d.]+) mg/) ?? [])[1]);
    const flags: string[] = [];
    if (TYPICAL[drug] && Number.isFinite(mg) && !TYPICAL[drug].includes(mg)) flags.push(`strength ${st} not a usual ${drug} unit dose: check the source row`);
    if (drug === "gatifloxacin" && /%/.test(st) && form === "infusion") flags.push("0.3 % w/v is an eye-drop strength; check whether this is really an infusion");
    if (drug === "nimesulide" && comps.length > 1 && mg > 100) flags.push("combination with nimesulide above 100 mg: check the strengths are not swapped");
    const scope = c.above_mg ? "strength-specific" : c.forms || c.release ? "formulation-specific" : "complete prohibition";
    const conf = m.kind === "review" ? "LOW (needs interpretation)" : flags.length ? "MEDIUM (data anomaly)" : scope === "complete prohibition" ? "HIGH" : "HIGH (condition met as listed)";
    for (const it of g[4] as (string | number)[][]) {
      rows.push([String(it[0]), String(it[2]), String(it[2]).split(/\s+/)[0], parts[0].replace(/=/g, " ").replace(/; /g, " + "), st, form, release, route, String(it[3] ?? ""), String(it[4] ?? ""), String(it[7] ?? ""), m.kind === "banned" ? "HELD (BANNED_SINGLE)" : "LISTED, NOT COMPARED (under review)", `R${String(no).padStart(2, "0")}`, scope, c.entry, `${m.rule.notification} (${m.rule.date})`, conf, flags.join("; "), "PENDING qualified review"]);
    }
  }
}
rows.sort((a, b) => a[12].localeCompare(b[12]) || a[1].localeCompare(b[1]));
const head = ["product_id", "product_name", "brand", "composition", "strength_of_banned_drug", "dosage_form", "release", "route", "manufacturer", "pack", "listed_price_2022_inr", "current_handling", "rule", "restriction_type", "official_entry", "notification", "confidence", "anomaly_flags", "review_status"];
writeFileSync("docs/qa/round2/regulatory-review/held-products-impact.csv", "﻿" + [head, ...rows].map((r) => r.map(q).join(",")).join("\r\n") + "\r\n");
const by = new Map<string, { banned: number; review: number; flagged: number }>();
for (const r of rows) { const e = by.get(r[12]) ?? { banned: 0, review: 0, flagged: 0 }; if (r[11].startsWith("HELD")) e.banned++; else e.review++; if (r[17]) e.flagged++; by.set(r[12], e); }
console.log("total rows", rows.length, "held", rows.filter((r) => r[11].startsWith("HELD")).length, "review", rows.filter((r) => !r[11].startsWith("HELD")).length, "flagged", rows.filter((r) => r[17]).length);
for (const [k, v] of [...by].sort()) console.log(k, JSON.stringify(v), cfg[Number(k.slice(1)) - 1].entry);
