// QA B3: prescription classification over the LIVE data.
// 1. Every distinct ingredient in public/data/shards: app's verdict vs an independent first-word match against the
//    sourced schedule record (data/curated/drug-schedules.json). Listed-but-reported-unlisted = missed classification.
// 2. Every external-form product the app calls "exempt": checked with an independent, wider list of corticosteroids and
//    antibiotics (Schedule H Notes 2 and 4 keep those covered) -> wrongly exempted = serious misclassification.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { scheduleFor } from "C:/Users/Admin/Documents/stripwise/src/lib/schedules";
import type { Form } from "C:/Users/Admin/Documents/stripwise/src/lib/types";
const ROOT = "C:/Users/Admin/Documents/stripwise";
const OUT = process.argv[2];
const rec = JSON.parse(readFileSync(`${ROOT}/data/curated/drug-schedules.json`, "utf8")) as Record<"X" | "H1" | "H" | "G", { name: string; status?: string; qualifier?: string }[]>;
const first = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, " ").trim().split(/\s+/)[0] ?? "";
const listed = new Map<string, string>();
for (const s of ["G", "H", "H1", "X"] as const) for (const e of rec[s]) {
  if (/not_yet|section_26B/.test(e.status ?? "") || /class entry/i.test(e.qualifier ?? "")) continue;
  for (const part of e.name.split(/,|;|\band\b/)) { const w = first(part); if (w.length >= 5 && !/^(sodium|potassium|calcium|magnesium|preparations|other|derivatives|salts)$/.test(w)) listed.set(w, s); }
}
// independent class lists (wider than the app's patterns), for Notes 2 and 4
const STEROIDS = /^(alclometasone|amcinonide|beclometasone|beclomethasone|betamethasone|budesonide|clobetasol|clobetasone|clocortolone|cortisone|deflazacort|desonide|desoximetasone|dexamethasone|diflorasone|diflucortolone|difluprednate|fluocinolone|fluocinonide|fluocortolone|fluorometholone|fluprednidene|flurandrenolide|fluticasone|halcinonide|halobetasol|hydrocortisone|loteprednol|methylprednisolone|mometasone|prednicarbate|prednisolone|prednisone|rimexolone|triamcinolone|ulobetasol)/;
const ANTIBIOTICS = /^(amikacin|amoxicillin|ampicillin|azithromycin|bacitracin|cefuroxime|chloramphenicol|ciprofloxacin|clarithromycin|clindamycin|colistin|doxycycline|erythromycin|framycetin|fusidic|gatifloxacin|gentamicin|gramicidin|levofloxacin|linezolid|lomefloxacin|minocycline|moxifloxacin|mupirocin|nadifloxacin|neomycin|norfloxacin|ofloxacin|ozenoxacin|polymyxin|retapamulin|rifampicin|rifaximin|silver sulfadiazine|silver sulphadiazine|sulfacetamide|tetracycline|tobramycin|vancomycin|besifloxacin|natamycin|nitrofurazone|metronidazole)/;
const EXTERNAL = new Set(["cream", "gel", "ointment", "lotion", "shampoo", "drops", "spray", "mouthwash"]);

const salts = new Map<string, number>(); const groups: { desc: string; form: Form; n: number; ex: string }[] = [];
for (const f of readdirSync(`${ROOT}/public/data/shards`)) {
  const g = JSON.parse(readFileSync(`${ROOT}/public/data/shards/${f}`, "utf8")).g as Record<string, [string, Form, string, number, [string, number, string][]][]>;
  for (const [, v] of Object.entries(g) as never as [string, [string, Form, string, number, [string, number, string][]]][]) {
    const [desc, form, , , items] = v;
    for (const c of desc.split(" | ")[0].split("; ")) { const s = c.split("=")[0]; salts.set(s, (salts.get(s) ?? 0) + items.length); }
    groups.push({ desc, form, n: items.length, ex: items[0]?.[2] ?? "" });
  }
}
// 1. per ingredient
const byVerdict: Record<string, number> = {}; const missed: { salt: string; products: number; listedAs: string }[] = [];
for (const [s, n] of salts) {
  const r = scheduleFor([s], "tablet");
  const v = r.kind === "unlisted" ? "unlisted" : r.kind === "scheduled" ? r.schedule : r.kind;
  byVerdict[v] = (byVerdict[v] ?? 0) + 1;
  const ind = listed.get(first(s));
  if (v === "unlisted" && ind) missed.push({ salt: s, products: n, listedAs: ind });
}
// 2. wrongly exempted external products
const wrongExempt: { desc: string; products: number; example: string; why: string }[] = []; let exemptGroups = 0, exemptProducts = 0;
for (const g of groups) {
  if (!EXTERNAL.has(g.form)) continue;
  const ss = g.desc.split(" | ")[0].split("; ").map((c) => c.split("=")[0]);
  const r = scheduleFor(ss, g.form);
  if (r.kind !== "external-exempt") continue;
  exemptGroups++; exemptProducts += g.n;
  const bad = ss.filter((s) => STEROIDS.test(s) || ANTIBIOTICS.test(s));
  if (bad.length) wrongExempt.push({ desc: g.desc, products: g.n, example: g.ex, why: bad.join(", ") });
}
const summary = { distinct_ingredients: salts.size, verdicts: byVerdict, listed_but_reported_unlisted: missed.length, listed_but_unlisted_products: missed.reduce((n, m) => n + m.products, 0),
  external_exempt_groups: exemptGroups, external_exempt_products: exemptProducts, wrongly_exempted_groups: wrongExempt.length, wrongly_exempted_products: wrongExempt.reduce((n, w) => n + w.products, 0) };
writeFileSync(OUT, JSON.stringify({ summary, missed: missed.sort((a, b) => b.products - a.products), wrongExempt }, null, 1));
console.log(JSON.stringify(summary, null, 1));
for (const m of missed.sort((a, b) => b.products - a.products).slice(0, 30)) console.log(`MISSED ${m.products}x ${m.salt} (record lists '${first(m.salt)}' under ${m.listedAs})`);
for (const w of wrongExempt.slice(0, 25)) console.log(`WRONG-EXEMPT ${w.products}x ${w.desc.slice(0, 70)} | ${w.example} | contains ${w.why}`);
