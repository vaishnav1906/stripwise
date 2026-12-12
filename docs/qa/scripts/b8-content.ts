// Content review aid: every listed ingredient with its app schedule chip, and every phrase that reads as an
// instruction (dose, timing, duration, how to use). Each is flagged for pharmacist review; nothing here is a verdict.
import { CONDITIONS, isRestricted } from "C:/Users/Admin/Documents/stripwise/src/lib/conditions";
import { scheduleFor } from "C:/Users/Admin/Documents/stripwise/src/lib/schedules";
import { canonicalSalt, findForm } from "C:/Users/Admin/Documents/stripwise/src/lib/normalise";
const INSTR = /\b(take|taken|after food|at night|apply|applied|rub|use for|only for|a few days|sips?|weekly|monthly|dose|times a day|every|before|do not|don't|avoid)\b/i;
let listed = 0, rx = 0; const rows: string[] = [];
for (const c of CONDITIONS) {
  if (isRestricted(c)) { rows.push(`${c.id.padEnd(18)} RESTRICTED (no medicines)`); continue; }
  for (const i of c.ingredients) {
    listed++;
    const s = scheduleFor([canonicalSalt(i.query.replace(/\b(gel|cream|nasal drops|drops)\b/gi, "").trim())], findForm(i.name.en)?.form ?? "tablet");
    const chip = s.kind === "scheduled" ? s.schedule : s.kind === "external-exempt" ? "exempt" : s.kind;
    if (s.kind === "scheduled" && s.schedule !== "G") rx++;
    const instr = INSTR.test(i.note.en) ? `  <- instruction-like: "${i.note.en}"` : "";
    rows.push(`${c.id.padEnd(18)} ${i.name.en.padEnd(36)} chip ${chip.padEnd(9)}${instr}`);
  }
  if (INSTR.test(c.doctor.en) && /\b(take|apply|dose)\b/i.test(c.doctor.en)) rows.push(`${c.id.padEnd(18)} doctor text instruction-like: ${c.doctor.en.slice(0, 90)}`);
}
console.log(rows.join("\n"));
console.log(`\nlisted ingredients on everyday pages: ${listed}; of them prescription-only (Sch. H/H1/X) by the app's own chips: ${rx}`);
