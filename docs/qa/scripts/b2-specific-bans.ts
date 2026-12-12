// QA B2: every in-force SPECIFIC ban in data/curated/banned-fdcs.json.
// 1. Live data: independent scan (own ingredient matching, not the app's) of public/data/shards for any group whose
//    ingredients are exactly a banned set (strength/form/release qualifiers reported, not used to excuse a hit).
// 2. Check page path: compose the ban as a user would type it, run it through the app's own parse + banned check, and
//    again with alternative spellings, to find bypasses.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { bannedRuleFor, loadBanned } from "C:/Users/Admin/Documents/stripwise/scripts/ingest/banned";
import { parseMedicine } from "C:/Users/Admin/Documents/stripwise/src/lib/normalise";

const ROOT = "C:/Users/Admin/Documents/stripwise";
const OUT = process.argv[2];
type Fdc = { ingredients: string[]; notification: string; date: string; status: string; type: string; as_notified?: string };
const all = (JSON.parse(readFileSync(`${ROOT}/data/curated/banned-fdcs.json`, "utf8")) as { fdcs: Fdc[] }).fdcs;
const specific = all.filter((f) => f.status === "in force" && f.type === "specific");
const rules = loadBanned();

// independent ingredient key: first meaningful word, a few synonyms; strengths stripped
const SYN: Record<string, string> = { amoxycillin: "amoxicillin", chlorphenamine: "chlorpheniramine", chlopheniramine: "chlorpheniramine", paracetamole: "paracetamol", acetaminophen: "paracetamol", frusemide: "furosemide", cefadroxyl: "cefadroxil", terfinadine: "terfenadine", levo: "levo", clavulanic: "clavulanate", tazobactum: "tazobactam", salbutamol: "salbutamol", thyroxine: "levothyroxine" };
const ikey = (s: string) => {
  const w = s.toLowerCase().replace(/\(.*?\)/g, " ").replace(/\d.*$/, " ").replace(/[^a-z ]/g, " ").trim().split(/\s+/).filter((x) => !/^(sodium|potassium|calcium|hydrochloride|hcl|ip|bp|usp|maleate|trihydrate|monohydrate|dihydrate|anhydrous|sulphate|sulfate|citrate|acetate|mesylate|besylate|succinate|tartrate|bromide|hydrobromide|sr|er|dr|ec|cr)$/.test(x));
  const k = w[0] ?? "";
  return SYN[k] ?? k;
};
const setKey = (xs: string[]) => [...new Set(xs.map(ikey).filter(Boolean))].sort().join("+");

// 1. live data scan
const banSets = new Map<string, Fdc[]>();
for (const f of specific) { const k = setKey(f.ingredients); if (k.includes("+")) banSets.set(k, [...(banSets.get(k) ?? []), f]); }
const liveHits: { ban: string; notification: string; descriptor: string; products: number; examples: string[] }[] = [];
for (const file of readdirSync(`${ROOT}/public/data/shards`)) {
  const g = JSON.parse(readFileSync(`${ROOT}/public/data/shards/${file}`, "utf8")).g as Record<string, [string, string, string, number, [string, number, string][]]>;
  for (const [, [desc, form, rel, , items]] of Object.entries(g)) {
    const k = setKey(desc.split(" | ")[0].split("; ").map((c) => c.split("=")[0]));
    const bans = banSets.get(k);
    if (bans) for (const b of bans) liveHits.push({ ban: b.as_notified ?? b.ingredients.join(" + "), notification: `${b.notification} ${b.date}`, descriptor: desc, products: items.length, examples: items.slice(0, 3).map((i) => i[2]) });
  }
}

// 2. Check-page path, original and alternative spellings
const typical: Record<string, string> = {};
const strengthFor = (ing: string) => (/\d/.test(ing) ? "" : " 100 mg");
const variants = (ing: string): string[] => {
  const v = [ing];
  const l = ing.toLowerCase();
  if (l.includes("amoxicillin")) v.push(ing.replace(/amoxicillin/i, "Amoxycillin"));
  if (l.includes("chlorpheniramine")) v.push(ing.replace(/chlorpheniramine/i, "Chlorphenamine"));
  if (l.includes("paracetamol")) v.push(ing.replace(/paracetamol/i, "Acetaminophen"));
  if (l.includes("cefixime")) v.push(ing.replace(/cefixime/i, "Cefixime Trihydrate"));
  if (l.includes("azithromycin")) v.push(ing.replace(/azithromycin/i, "Azithromycin Dihydrate"));
  if (l.includes("ofloxacin") && !l.includes("levo")) v.push(ing.replace(/ofloxacin/i, "Ofloxacin IP"));
  if (l.includes("nimesulide")) v.push(ing.replace(/nimesulide/i, "Nimesulid"));
  return v;
};
let tested = 0, detected = 0; const missed: { ban: string; typed: string; notification: string }[] = []; let variantTested = 0, variantDetected = 0; const variantMissed: { ban: string; typed: string }[] = [];
for (const f of specific) {
  if (f.ingredients.length < 2) continue;
  const formWord = /inj/i.test(f.as_notified ?? "") ? " injection" : /syrup|suspension|liquid/i.test(f.as_notified ?? "") ? " syrup" : /cream|gel|ointment/i.test(f.as_notified ?? "") ? " cream" : "";
  const qual = /\(sr\)|sustained|prolonged|extended/i.test(f.as_notified ?? f.ingredients.join(" ")) ? " sustained release" : /dispersible/i.test(f.as_notified ?? "") ? " dispersible" : /enteric|gastro/i.test(f.as_notified ?? "") ? " gastro-resistant" : "";
  const typedIngs = f.ingredients.map((i) => i.replace(/\(.*?\)/g, "").trim() + strengthFor(i));
  const typed = typedIngs.join(" + ") + qual + formWord;
  const formHint = formWord.includes("injection") ? "injection" : formWord.includes("syrup") ? "syrup" : formWord.includes("cream") ? "cream" : "tablet";
  tested++;
  const hit = bannedRuleFor(parseMedicine(typed, formHint as never), rules);
  if (hit) detected++; else missed.push({ ban: f.as_notified ?? f.ingredients.join(" + "), typed, notification: `${f.notification} ${f.date}` });
  // alternative spellings, one ingredient at a time
  f.ingredients.forEach((ing, i) => {
    for (const alt of variants(ing).slice(1)) {
      const t2 = [...typedIngs.slice(0, i), alt.replace(/\(.*?\)/g, "").trim() + strengthFor(alt), ...typedIngs.slice(i + 1)].join(" + ") + qual + formWord;
      variantTested++;
      if (bannedRuleFor(parseMedicine(t2, formHint as never), rules)) variantDetected++; else variantMissed.push({ ban: f.as_notified ?? "", typed: t2 });
    }
  });
}
const summary = {
  specific_in_force: specific.length, multi_ingredient: specific.filter((f) => f.ingredients.length > 1).length,
  live_groups_matching_a_ban_set: liveHits.length, live_products_in_them: liveHits.reduce((n, h) => n + h.products, 0),
  check_path_tested: tested, check_path_detected: detected, check_path_missed: missed.length,
  spelling_variants_tested: variantTested, spelling_variants_detected: variantDetected,
};
writeFileSync(OUT, JSON.stringify({ summary, liveHits, missed, variantMissed }, null, 1));
console.log(JSON.stringify(summary, null, 1));
for (const h of liveHits.slice(0, 40)) console.log(`LIVE ${h.products}x | ${h.notification} | ban: ${h.ban.slice(0, 60)} | group: ${h.descriptor.slice(0, 70)} | ${h.examples.join(", ").slice(0, 60)}`);
for (const m of missed.slice(0, 25)) console.log(`MISSED-CHECK | ${m.notification} | typed: ${m.typed.slice(0, 110)}`);
for (const m of variantMissed.slice(0, 12)) console.log(`MISSED-SPELLING | typed: ${m.typed.slice(0, 120)}`);
