// Realistic Check-page inputs (as a user would type from a strip) for known-banned combinations; app's own path.
import { bannedRuleFor, loadBanned } from "C:/Users/Admin/Documents/stripwise/scripts/ingest/banned";
import { parseMedicine } from "C:/Users/Admin/Documents/stripwise/src/lib/normalise";
const rules = loadBanned();
const cases: [string, string, string][] = [
  ["Azithromycin 250 mg + Cefixime 200 mg", "tablet", "S.O. 4422(E)"],
  ["Azithromycin Dihydrate 250 mg + Cefixime Trihydrate 200 mg", "tablet", "S.O. 4422(E)"],
  ["Amoxycillin 250 mg + Dicloxacillin 250 mg", "capsule", "S.O. 4423(E)"],
  ["Nimesulide 100 mg + Paracetamol 325 mg dispersible", "tablet", "S.O. 2394(E)"],
  ["Ofloxacin 50 mg/5 ml + Ornidazole 125 mg/5 ml", "suspension", "S.O. 4684(E)"],
  ["Ofloxacin 50 mg/5 ml + Ornidazole 125 mg/5 ml", "syrup", "S.O. 4684(E)"],
  ["Ofloxacin 200 mg + Ornidazole 500 mg per 100 ml", "infusion", "S.O. 4703(E)"],
  ["Aceclofenac 50 mg/5 ml + Paracetamol 125 mg/5 ml", "suspension", "S.O. 3408(E)"],
  ["Escitalopram 10 mg + L-Methylfolate 7.5 mg", "tablet", "S.O. 4456(E)"],
  ["Chlorpheniramine Maleate 4 mg/5 ml + Codeine Phosphate 10 mg/5 ml", "syrup", "S.O. 2398(E)"],
  ["Chlorphenamine Maleate 4 mg/5 ml + Codeine Phosphate 10 mg/5 ml", "syrup", "S.O. 2398(E)"],
  ["Camylofin 25 mg + Paracetamol 300 mg", "tablet", "S.O. 3412(E)"],
  ["Haloperidol 5 mg + Trihexyphenidyl 2 mg", "tablet", "G.S.R. 170(E) category"],
  ["Flupentixol 0.5 mg + Melitracen 10 mg", "tablet", "G.S.R. 377/498(E) category"],
  ["Nalidixic Acid 300 mg + Metronidazole 200 mg", "tablet", "G.S.R. 170(E) category"],
  ["Loperamide 2 mg + Furazolidone 100 mg", "capsule", "G.S.R. 170(E) category"],
  ["Analgin 500 mg + Paracetamol 325 mg", "tablet", "G.S.R. 405(E) category"],
  ["Cetirizine 5 mg + Paracetamol 325 mg + Phenylephrine 10 mg", "tablet", "S.O. 3385(E)"],
  ["Paracetamol 325 mg + Cetirizine 5 mg + Phenylephrine Hydrochloride 10 mg", "tablet", "S.O. 3385(E)"],
];
let ok = 0;
for (const [text, form, ban] of cases) {
  const hit = bannedRuleFor(parseMedicine(text, form as never), rules);
  if (hit) ok++;
  console.log(`${hit ? "DETECTED" : "MISSED  "} | ${ban.padEnd(26)} | ${text} [${form}]${hit ? " -> " + hit.notification : ""}`);
}
console.log(`${ok}/${cases.length} detected`);
