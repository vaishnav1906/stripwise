// App verdicts vs the blind official-text check (CDSCO consolidated Drugs Rules, read independently).
import { scheduleFor } from "C:/Users/Admin/Documents/stripwise/src/lib/schedules";
// expected: what the OFFICIAL text supports for an ORAL tablet/capsule (class entries -> H; H1 named -> H1;
// G named -> G; "none" -> not listed by name, where the app must NOT claim a schedule)
const E: [string, string][] = [["paracetamol","none"],["ibuprofen","H"],["atorvastatin","H"],["rosuvastatin","none"],["metformin","G"],["glimepiride","H"],["amlodipine","H"],["telmisartan","H"],["metoprolol tartrate","H"],["metoprolol succinate","H"],["isosorbide mononitrate","H"],["pantoprazole","H"],["omeprazole","H"],["rabeprazole","H"],["cetirizine","H"],["levocetirizine","H"],["fexofenadine","H"],["montelukast","H"],["azithromycin","H"],["amoxicillin","H"],["cefixime","H1"],["ciprofloxacin","H"],["levofloxacin","H1"],["moxifloxacin","H1"],["amikacin","H"],["prednisolone","H"],["loteprednol","H"],["dexamethasone","H"],["timolol","H"],["ketorolac","H"],["alprazolam","H1"],["clonazepam","H"],["tramadol","H1"],["zolpidem","H1"],["codeine","H1"],["pregabalin","H1*"],["levothyroxine","none"],["chlorpheniramine maleate","G"],["domperidone","H"],["ondansetron","none"],["diclofenac","H"]];
let ok = 0; const rows: string[] = [];
for (const [s, exp] of E) {
  const r = scheduleFor([s], s === "timolol" || s === "loteprednol" || s === "ketorolac" ? "tablet" : "tablet");
  const got = r.kind === "unlisted" ? "none" : r.kind === "scheduled" ? r.schedule : r.kind;
  const pass = got === exp.replace("*", "");
  if (pass) ok++;
  rows.push(`${pass ? "PASS" : "FAIL"} ${s.padEnd(26)} official ${exp.padEnd(5)} app ${got}`);
}
console.log(rows.join("\n")); console.log(`${ok}/${E.length} agree (* pregabalin: H1 by G.S.R. 377(E) 2026, after the 2022 text)`);
// external-use rules from the verbatim Notes 2 and 4
const X: [string[], string, string, string][] = [
  [["timolol"], "drops", "exempt-H", "Note 2: external, no antibiotic/steroid"],
  [["loteprednol etabonate"], "drops", "H", "Note 2 carve-back (steroid eye drop) + Note 4"],
  [["amikacin"], "drops", "H", "Note 2 carve-back (antibiotic eye/ear drop)"],
  [["moxifloxacin"], "drops", "H1", "named H1 (no external exemption in H1)"],
  [["mupirocin"], "ointment", "exempt-H", "Note 2: skin antibiotic is external use, not eye/ear/nose"],
  [["fusidic acid"], "cream", "exempt-H", "Note 2: skin antibiotic"],
  [["clobetasol propionate"], "cream", "H", "Note 4: topical steroid"],
  [["hydroquinone"], "cream", "H", "Note 4: hydroquinone for topical use"],
  [["hydroquinone", "tretinoin", "mometasone"], "cream", "H", "Note 4"],
  [["diclofenac"], "gel", "exempt-H", "Note 2"],
];
let ok2 = 0;
for (const [s, f, exp, why] of X) {
  const r = scheduleFor(s, f as never);
  const got = r.kind === "unlisted" ? "none" : r.kind === "external-exempt" ? `exempt-${r.schedule}` : r.kind === "scheduled" ? r.schedule : r.kind;
  const pass = got === exp; if (pass) ok2++;
  console.log(`${pass ? "PASS" : "FAIL"} ${s.join("+").padEnd(36)} ${f.padEnd(9)} expected ${exp.padEnd(9)} app ${got.padEnd(9)} (${why})`);
}
console.log(`${ok2}/${X.length} external-use cases agree`);
