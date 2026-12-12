// dev aid: show a rule and a parsed input side by side
import { banKey } from "../../../src/lib/banned";
import { loadBanned } from "../../../scripts/ingest/banned";
import { parseMedicine } from "../../../src/lib/normalise";
const rules = loadBanned();
const cases: [string, string][] = [
  ["S.O. 3430(E)", "Glucosamine Sulphate Potassium chloride + Calcium Carbonate from an organic source eq. to elemental calcium + Vitamin D3 tablet"],
  ["S.O. 3344(E)", "Tranexamic acid + Mefenamic acid + Vitamin K1 tablet"],
  ["S.O. 3396(E)", "Etofylline + Theophylline anhydrous eq. to Theophylline hydrate + Ambroxol HCl tablet"],
  ["S.O. 4487(E)", "Metformin 500mg + Pioglitazone5mg tablet"],
  ["S.O. 4412(E)", "Serratiopeptidase + Diclofenac Potassium + Doxycycline tablets"],
];
for (const [so, text] of cases) {
  const p = parseMedicine(text);
  console.log(`\n${so}\n  input : ${JSON.stringify(p.components.map((c) => [c.salt, banKey(c.salt), c.strength?.value]))} form=${p.form} rel=${p.release}`);
  for (const r of rules.filter((r) => r.notification === so)) console.log(`  rule  : ${JSON.stringify(r.salts.map((s) => [s[0], banKey(s[0])]))} variants=${JSON.stringify(r.variants)} forms=${r.forms} rel=${r.release}`);
}
