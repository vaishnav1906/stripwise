// Numbers a person types (deep QA of 27 Dec 2026, D3).
//   - An amount above ASK_ABOVE_PER_DAY a day is asked about before any monthly figure or saving is built on it. This
//     catches typing slips (100 for 10) and amounts nobody should read as normal. It is NOT a dose check: the app has no
//     maximum doses, and an amount that isn't asked about has not been judged safe.
//   - No saving is ever worked out above that amount, even once confirmed: only the cost (batch 6A). A bigger saving for
//     taking more is the last thing to show there. Real maximum doses need a pharmacist's numbers.
//   - A number that can't be right (zero, negative, half a tablet in a pack) is explained, never silently dropped, and
//     never replaces what was saved before.
import type { PackUnit } from "./types";

export const ASK_ABOVE_PER_DAY = 10;
/** Units taken one by one. Millilitres and grams are not: 15 ml a day is an ordinary amount of a syrup. */
const COUNTED: ReadonlySet<PackUnit> = new Set<PackUnit>(["tablet", "capsule", "sachet", "vial", "dose"]);

/** Must the person confirm this daily amount first? `confirmed` is the amount already confirmed, if any. */
export function mustConfirm(perDay: number | null | undefined, unit: PackUnit, confirmed?: number | null): boolean {
  return perDay != null && Number.isFinite(perDay) && perDay > ASK_ABOVE_PER_DAY && COUNTED.has(unit) && confirmed !== perDay;
}

export type NumberKind = "positive" | "whole";
/** What a pack holds: whole tablets, but 7.5 ml is a real bottle */
export const packKind = (unit: PackUnit): NumberKind => (COUNTED.has(unit) || unit === "unit" ? "whole" : "positive");

/** What is wrong with a typed number, or null (also for an empty box: that is "not given", not a mistake). */
export function numberProblem(text: string, kind: NumberKind = "positive"): NumberKind | null {
  if (text.trim() === "") return null;
  const n = Number(text);
  if (!Number.isFinite(n) || n <= 0) return "positive";
  return kind === "whole" && !Number.isInteger(n) ? "whole" : null;
}

/** The number typed, or undefined when it is empty or can't be right */
export function typedNumber(text: string, kind: NumberKind = "positive"): number | undefined {
  return text.trim() === "" || numberProblem(text, kind) !== null ? undefined : Number(text);
}

/** Is this amount too high for a saving to be shown, confirmed or not? */
export const noSavingAt = (perDay: number | null | undefined, unit: PackUnit): boolean => mustConfirm(perDay, unit);

/** The daily amount a monthly SAVING may use: none while it is wrong or too high */
export function usablePerDay(values: { perDay: string }, unit: PackUnit): number | undefined {
  const perDay = typedNumber(values.perDay);
  return noSavingAt(perDay, unit) ? undefined : perDay;
}
