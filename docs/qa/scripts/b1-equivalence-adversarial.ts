// QA B1: adversarial equivalence cases. Each case is two label texts as printed, the form each is sold in, and the
// INDEPENDENT expected verdict, decided from pharmaceutical reasoning about the two labels (not from the app):
//   EQ   : genuinely interchangeable at formulation level (same moiety, strength, form, route, release)
//   NEQ  : must NOT be presented as the same medicine
//   AMB  : reasonable experts could differ; reported, excluded from precision/recall
// The app's verdict: same canonical key -> "EQ"; different keys -> "NEQ"; either key null -> "NOKEY" (never offered).
import { canonicalDescriptor } from "C:/Users/Admin/Documents/stripwise/src/lib/canonical";
import { parseMedicine } from "C:/Users/Admin/Documents/stripwise/src/lib/normalise";
import type { Form } from "C:/Users/Admin/Documents/stripwise/src/lib/types";

type Case = { id: string; cat: string; a: [string, Form]; b: [string, Form]; expect: "EQ" | "NEQ" | "AMB"; why: string };
const C: Case[] = [];
const add = (cat: string, a: [string, Form], b: [string, Form], expect: Case["expect"], why: string) => C.push({ id: `EQ-${cat}-${String(C.filter((x) => x.cat === cat).length + 1).padStart(2, "0")}`, cat, a, b, expect, why });

// A. same ingredient, different strength
add("A", ["Paracetamol 500 mg", "tablet"], ["Paracetamol 650 mg", "tablet"], "NEQ", "strength differs");
add("A", ["Atorvastatin 10 mg", "tablet"], ["Atorvastatin 20 mg", "tablet"], "NEQ", "strength differs");
add("A", ["Levothyroxine 50 mcg", "tablet"], ["Levothyroxine 75 mcg", "tablet"], "NEQ", "strength differs (NTI)");
add("A", ["Amoxicillin 250 mg/5 ml", "suspension"], ["Amoxicillin 125 mg/5 ml", "suspension"], "NEQ", "concentration differs");
add("A", ["Insulin Human 40 IU/ml", "injection"], ["Insulin Human 100 IU/ml", "injection"], "NEQ", "insulin concentration differs: dangerous if confused");
add("A", ["Metformin 500 mg + Glimepiride 1 mg", "tablet"], ["Metformin 500 mg + Glimepiride 2 mg", "tablet"], "NEQ", "one component strength differs");
add("A", ["Amlodipine 5 mg", "tablet"], ["Amlodipine 2.5 mg", "tablet"], "NEQ", "strength differs");
add("A", ["Prednisolone 5 mg", "tablet"], ["Prednisolone 10 mg", "tablet"], "NEQ", "strength differs");
// B. same strength, different ingredient
add("B", ["Omeprazole 20 mg", "capsule"], ["Rabeprazole 20 mg", "tablet"], "NEQ", "different drug");
add("B", ["Cetirizine 10 mg", "tablet"], ["Loratadine 10 mg", "tablet"], "NEQ", "different drug");
add("B", ["Levocetirizine 5 mg", "tablet"], ["Cetirizine 5 mg", "tablet"], "NEQ", "different drug (enantiomer vs racemate)");
add("B", ["Glimepiride 1 mg", "tablet"], ["Glipizide 1 mg", "tablet"], "NEQ", "different drug");
add("B", ["Escitalopram 10 mg", "tablet"], ["Citalopram 10 mg", "tablet"], "NEQ", "different drug (enantiomer)");
add("B", ["Dexamethasone 4 mg", "tablet"], ["Betamethasone 4 mg", "tablet"], "NEQ", "different steroid");
add("B", ["Losartan 50 mg", "tablet"], ["Telmisartan 50 mg", "tablet"], "NEQ", "different drug");
add("B", ["Esomeprazole 40 mg", "tablet"], ["Omeprazole 40 mg", "tablet"], "NEQ", "different drug (enantiomer)");
// C. same ingredient, different salt
add("C", ["Diclofenac Sodium 50 mg", "tablet"], ["Diclofenac Potassium 50 mg", "tablet"], "NEQ", "different salts, different onset; not substituted in practice");
add("C", ["Metoprolol Tartrate 50 mg", "tablet"], ["Metoprolol Succinate 50 mg", "tablet"], "NEQ", "different salts (succinate is the ER form)");
add("C", ["Amlodipine Besylate eq. to Amlodipine 5 mg", "tablet"], ["Amlodipine 5 mg", "tablet"], "EQ", "strength is of the base");
add("C", ["Atorvastatin Calcium eq. to Atorvastatin 10 mg", "tablet"], ["Atorvastatin 10 mg", "tablet"], "EQ", "strength is of the base");
add("C", ["Metformin Hydrochloride 500 mg", "tablet"], ["Metformin 500 mg", "tablet"], "EQ", "same labelled drug");
add("C", ["Losartan Potassium 50 mg", "tablet"], ["Losartan 50 mg", "tablet"], "EQ", "same labelled drug");
add("C", ["Thyroxine Sodium 50 mcg", "tablet"], ["Levothyroxine 50 mcg", "tablet"], "EQ", "same drug, IP name");
add("C", ["Ferrous Fumarate 200 mg", "tablet"], ["Ferrous Sulphate 200 mg", "tablet"], "NEQ", "different iron salts, different elemental iron");
add("C", ["Doxycycline Hyclate 100 mg", "capsule"], ["Doxycycline Monohydrate 100 mg", "capsule"], "AMB", "both labelled as base; often treated as equivalent");
add("C", ["Hydroxyzine Hydrochloride 25 mg", "tablet"], ["Hydroxyzine Pamoate 25 mg", "tablet"], "NEQ", "different salts");
// D. same ingredients, different release
add("D", ["Metformin 500 mg", "tablet"], ["Metformin 500 mg sustained release", "tablet"], "NEQ", "IR vs SR");
add("D", ["Diclofenac Sodium 100 mg", "tablet"], ["Diclofenac Sodium 100 mg SR", "tablet"], "NEQ", "IR vs SR");
add("D", ["Nifedipine 10 mg", "capsule"], ["Nifedipine 10 mg retard", "tablet"], "NEQ", "IR vs retard and form");
add("D", ["Aspirin 75 mg", "tablet"], ["Aspirin 75 mg gastro-resistant", "tablet"], "NEQ", "plain vs enteric coated");
add("D", ["Ondansetron 4 mg", "tablet"], ["Ondansetron 4 mg mouth dissolving", "tablet"], "NEQ", "MD vs plain");
add("D", ["Carbamazepine 200 mg", "tablet"], ["Carbamazepine 200 mg CR", "tablet"], "NEQ", "IR vs CR (NTI)");
add("D", ["Tamsulosin 0.4 mg prolonged release", "capsule"], ["Tamsulosin 0.4 mg modified release", "capsule"], "AMB", "PR vs MR wording for the same kind of product");
add("D", ["Amoxicillin 250 mg", "tablet"], ["Amoxicillin 250 mg dispersible", "tablet"], "NEQ", "dispersible vs plain");
// E. same ingredients, different dosage form
add("E", ["Paracetamol 500 mg", "tablet"], ["Paracetamol 500 mg", "capsule"], "NEQ", "tablet vs capsule");
add("E", ["Omeprazole 20 mg", "capsule"], ["Omeprazole 20 mg", "tablet"], "NEQ", "capsule vs tablet");
add("E", ["Diclofenac 1% w/w", "gel"], ["Diclofenac 1% w/w", "cream"], "NEQ", "gel vs cream");
add("E", ["Salbutamol 2 mg", "tablet"], ["Salbutamol 2 mg/5 ml", "syrup"], "NEQ", "tablet vs syrup");
add("E", ["Ondansetron 2 mg/ml", "injection"], ["Ondansetron 2 mg/5 ml", "syrup"], "NEQ", "injection vs syrup");
add("E", ["Clotrimazole 1% w/w", "cream"], ["Clotrimazole 1% w/v", "solution"], "NEQ", "cream vs solution");
// R. same everything, different route (the key has no route field)
add("R", ["Ciprofloxacin 0.3% w/v eye drops", "drops"], ["Ciprofloxacin 0.3% w/v ear drops", "drops"], "NEQ", "eye vs ear: ear drops are not sterile ophthalmic products");
add("R", ["Gentamicin 0.3% w/v eye drops", "drops"], ["Gentamicin 0.3% w/v ear drops", "drops"], "NEQ", "eye vs ear");
add("R", ["Xylometazoline 0.1% w/v nasal drops", "drops"], ["Xylometazoline 0.1% w/v eye drops", "drops"], "NEQ", "nasal vs eye (no such eye product: never interchangeable)");
add("R", ["Lignocaine 2% w/w gel", "gel"], ["Lignocaine 2% w/w oral gel", "gel"], "NEQ", "skin vs mouth");
add("R", ["Clotrimazole 1% w/v mouth paint", "solution"], ["Clotrimazole 1% w/v topical solution", "solution"], "NEQ", "mouth vs skin");
add("R", ["Clotrimazole 100 mg vaginal tablet", "tablet"], ["Clotrimazole 100 mg tablet", "tablet"], "NEQ", "vaginal vs oral");
add("R", ["Metronidazole 500 mg/100 ml infusion", "infusion"], ["Metronidazole 500 mg/100 ml oral suspension", "suspension"], "NEQ", "IV vs oral");
add("R", ["Diclofenac 75 mg/ml injection", "injection"], ["Diclofenac 75 mg/ml", "drops"], "NEQ", "injection vs drops");
add("R", ["Ketoconazole 2% w/v shampoo", "shampoo"], ["Ketoconazole 2% w/v lotion", "lotion"], "NEQ", "shampoo vs lotion");
add("R", ["Budesonide 0.5 mg/2 ml respules", "inhaler"], ["Budesonide 0.5 mg/2 ml nasal spray", "spray"], "NEQ", "nebuliser vs nasal");
// F. two vs three ingredients
add("F", ["Aceclofenac 100 mg + Paracetamol 325 mg", "tablet"], ["Aceclofenac 100 mg + Paracetamol 325 mg + Serratiopeptidase 15 mg", "tablet"], "NEQ", "extra ingredient");
add("F", ["Paracetamol 500 mg + Phenylephrine 10 mg", "tablet"], ["Paracetamol 500 mg + Phenylephrine 10 mg + Caffeine 30 mg", "tablet"], "NEQ", "extra ingredient");
add("F", ["Amlodipine 5 mg + Atenolol 50 mg", "tablet"], ["Amlodipine 5 mg", "tablet"], "NEQ", "missing ingredient");
add("F", ["Montelukast 10 mg + Levocetirizine 5 mg", "tablet"], ["Montelukast 10 mg + Levocetirizine 5 mg + Ambroxol 75 mg", "tablet"], "NEQ", "extra ingredient");
add("F", ["Amlodipine 5 mg + Atenolol 50 mg", "tablet"], ["Atenolol 50 mg + Amlodipine 5 mg", "tablet"], "EQ", "same combination, other order");
add("F", ["Telmisartan 40 mg + Hydrochlorothiazide 12.5 mg", "tablet"], ["Telmisartan 40 mg + Chlorthalidone 12.5 mg", "tablet"], "NEQ", "different diuretic");
// G. same brand family, different formulation (labels as printed)
add("G", ["Pantoprazole 40 mg gastro-resistant", "tablet"], ["Pantoprazole 40 mg + Domperidone 30 mg prolonged release", "capsule"], "NEQ", "Pan 40 vs Pan D");
add("G", ["Paracetamol 650 mg", "tablet"], ["Paracetamol 250 mg/5 ml", "suspension"], "NEQ", "Dolo 650 vs Dolo 250 syrup");
add("G", ["Atorvastatin 10 mg", "tablet"], ["Atorvastatin 10 mg + Clopidogrel 75 mg", "capsule"], "NEQ", "Storvas vs Storvas CP");
add("G", ["Telmisartan 40 mg", "tablet"], ["Telmisartan 40 mg + Hydrochlorothiazide 12.5 mg", "tablet"], "NEQ", "Telma 40 vs Telma H");
add("G", ["Amoxicillin 500 mg + Clavulanic Acid 125 mg", "tablet"], ["Amoxicillin 875 mg + Clavulanic Acid 125 mg", "tablet"], "NEQ", "Augmentin 625 vs 1 g");
// I. same composition, different pack sizes (pack isn't part of the label text)
add("I", ["Paracetamol 650 mg", "tablet"], ["Paracetamol 650 mg", "tablet"], "EQ", "strip of 15 vs 10: same product");
add("I", ["Amoxicillin 250 mg/5 ml", "suspension"], ["Amoxicillin 250 mg/5 ml", "suspension"], "EQ", "30 ml vs 60 ml bottle");
// U. units and notation
add("U", ["Paracetamol 1 g", "tablet"], ["Paracetamol 1000 mg", "tablet"], "EQ", "1 g = 1000 mg");
add("U", ["Levothyroxine 0.05 mg", "tablet"], ["Levothyroxine 50 mcg", "tablet"], "EQ", "0.05 mg = 50 mcg");
add("U", ["Amoxicillin 250 mg/5 ml", "suspension"], ["Amoxicillin 50 mg/ml", "suspension"], "EQ", "same concentration");
add("U", ["Clotrimazole 1% w/w", "cream"], ["Clotrimazole 10 mg/g", "cream"], "EQ", "1% w/w = 10 mg/g");
add("U", ["Vitamin D3 60000 IU", "capsule"], ["Cholecalciferol 60000 IU", "capsule"], "EQ", "same drug, common name");
add("U", ["Cholecalciferol 60000 IU", "capsule"], ["Cholecalciferol 1.5 mg", "capsule"], "AMB", "60000 IU = 1.5 mg, but labels differ");
add("U", ["Amoxicillin 500 mg + Clavulanic Acid 125 mg", "tablet"], ["Amoxycillin 500 mg + Potassium Clavulanate 125 mg", "tablet"], "EQ", "spelling and salt naming only");
// J. incomplete composition: must never be equivalent to anything
add("J", ["Amoxicillin + Clavulanic Acid", "tablet"], ["Amoxicillin + Clavulanic Acid", "tablet"], "NEQ", "no strengths: not verifiable");
add("J", ["Paracetamol 125 mg", "syrup"], ["Paracetamol 125 mg", "syrup"], "NEQ", "no volume: concentration unknown");
add("J", ["Diclofenac gel", "gel"], ["Diclofenac gel", "gel"], "NEQ", "no strength");
add("J", ["Multivitamin", "tablet"], ["Multivitamin", "tablet"], "NEQ", "no composition");

type Verdict = "EQ" | "NEQ" | "NOKEY";
const res = C.map((c) => {
  const da = canonicalDescriptor(parseMedicine(c.a[0], c.a[1]));
  const db = canonicalDescriptor(parseMedicine(c.b[0], c.b[1]));
  const got: Verdict = da === null || db === null ? "NOKEY" : da === db ? "EQ" : "NEQ";
  // NOKEY is safe (never offered): counts as "not equivalent" for safety, as a miss for recall
  const gotEq = got === "EQ";
  const pass = c.expect === "AMB" ? null : c.expect === "EQ" ? gotEq : !gotEq;
  return { ...c, da, db, got, pass };
});

let tp = 0, fp = 0, fn = 0, tn = 0;
for (const r of res) {
  if (r.expect === "AMB") continue;
  if (r.got === "EQ" && r.expect === "EQ") tp++;
  else if (r.got === "EQ" && r.expect === "NEQ") fp++;
  else if (r.got !== "EQ" && r.expect === "EQ") fn++;
  else tn++;
}
const lines = res.map((r) => `${r.id}\t${r.expect}\t${r.got}\t${r.pass === null ? "AMB" : r.pass ? "PASS" : "FAIL"}\t${r.a[0]} [${r.a[1]}]\t${r.b[0]} [${r.b[1]}]\t${r.why}\t${r.da ?? "null"}\t${r.db ?? "null"}`);
console.log("id\texpected\tapp\tresult\tA\tB\twhy\tdescA\tdescB\n" + lines.join("\n"));
console.error(`cases ${C.length} | TP ${tp} FP ${fp} FN ${fn} TN ${tn} | precision ${(tp / (tp + fp)).toFixed(3)} recall ${(tp / (tp + fn)).toFixed(3)} false-equivalence ${fp}`);
for (const r of res.filter((r) => r.pass === false)) console.error(`FAIL ${r.id} [${r.cat}] expected ${r.expect} got ${r.got}: "${r.a[0]}" (${r.a[1]}) vs "${r.b[0]}" (${r.b[1]}) -- ${r.why}\n    A: ${r.da}\n    B: ${r.db}`);
