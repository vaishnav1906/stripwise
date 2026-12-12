// dev spot-check of schedule outcomes for external-use forms (Notes 2 and 4)
import { scheduleFor } from "../../../src/lib/schedules";
const c = (s: string[], f: string) => { const r = scheduleFor(s, f as never) as { kind: string; schedule?: string }; return r.kind + (r.schedule ? " " + r.schedule : ""); };
const cases: [string[], string][] = [[["loteprednol etabonate"], "drops"], [["amikacin"], "drops"], [["tobramycin", "dexamethasone"], "drops"], [["timolol"], "drops"], [["sodium hyaluronate"], "drops"], [["hydroquinone"], "cream"], [["hydroquinone", "tretinoin", "mometasone"], "cream"], [["fluticasone propionate"], "spray"], [["moxifloxacin"], "drops"], [["ketorolac"], "drops"], [["mupirocin"], "ointment"], [["diclofenac"], "gel"], [["framycetin"], "cream"]];
for (const [s, f] of cases) console.log(s.join("+").padEnd(40), f.padEnd(9), c(s, f));
