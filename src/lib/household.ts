// "My medicines": what the household spends a month, and what it could save, medicine by medicine.
// Same rule as everywhere else: a saving is only worked out when both prices are per the SAME unit.
import type { PackUnit } from "./types";

export type Choice = "current" | "brand" | "generic";

export type PricePoint = { name: string; unitPrice: number; unitType: PackUnit; label?: string };

export type HouseholdInput = {
  /** What is taken today: the person's own price if they gave one, else the listed price */
  current: PricePoint | null;
  /** The cheapest exact-equivalent brand (tier 2) */
  brand: PricePoint | null;
  /** The cheapest Jan Aushadhi or generic-chain equivalent (tier 3) */
  generic: PricePoint | null;
  unitsPerMonth: number | null;
  choice: Choice;
  /** NTI or modified-release: no switch is suggested, so it adds nothing to the "could save" figure */
  careful?: boolean;
};

export type HouseholdLine = {
  currentMonthly: number | null;
  chosenMonthly: number | null;
  /** current - chosen; null when it can't be compared (no amount, no price, or different units) */
  monthlySaving: number | null;
  /** The best saving possible for this medicine (cheapest comparable option) */
  potentialMonthlySaving: number | null;
  /** The option chosen is priced in a different unit from today's, so no saving is shown */
  unitMismatch: boolean;
};

const r2 = (n: number) => Math.round(n * 100) / 100;

/** 1/day -> 30 a month; a custom monthly amount wins. */
export function unitsPerMonth(perDay?: number, perMonth?: number): number | null {
  if (perMonth !== undefined && Number.isFinite(perMonth) && perMonth > 0) return perMonth;
  if (perDay !== undefined && Number.isFinite(perDay) && perDay > 0) return r2(perDay * 30);
  return null;
}

/** What an item comes to per day, whichever way its amount was given */
export function perDayOf(item: { perDay?: number; perMonth?: number }): number | null {
  const units = unitsPerMonth(item.perDay, item.perMonth);
  return units === null ? null : r2(units / 30);
}

export function householdLine(input: HouseholdInput): HouseholdLine {
  const { current, unitsPerMonth: units } = input;
  const chosen = input.choice === "brand" ? input.brand : input.choice === "generic" ? input.generic : current;
  const monthly = (p: PricePoint | null) => (p && units ? r2(p.unitPrice * units) : null);
  const currentMonthly = monthly(current);
  const chosenMonthly = monthly(chosen);
  const unitMismatch = Boolean(current && chosen && current.unitType !== chosen.unitType);

  let monthlySaving: number | null = null;
  if (currentMonthly !== null && chosenMonthly !== null && !unitMismatch) monthlySaving = r2(currentMonthly - chosenMonthly);

  const options = [input.brand, input.generic].filter((p): p is PricePoint => Boolean(p && current && p.unitType === current.unitType));
  const cheapest = options.sort((a, b) => a.unitPrice - b.unitPrice)[0];
  const potential = !input.careful && currentMonthly !== null && cheapest && units ? r2(Math.max(0, currentMonthly - cheapest.unitPrice * units)) : null;

  return { currentMonthly, chosenMonthly, monthlySaving, potentialMonthlySaving: potential, unitMismatch };
}

export type HouseholdSummary = {
  /** Medicines with an amount and a comparable price, counted in the totals */
  counted: number;
  /** Medicines left out of the totals (no amount, no price, or different units) */
  skipped: number;
  currentMonthly: number;
  chosenMonthly: number;
  monthlySaving: number;
  yearlySaving: number;
  potentialMonthlySaving: number;
  potentialYearlySaving: number;
};

export function householdSummary(lines: HouseholdLine[]): HouseholdSummary {
  let counted = 0;
  let currentMonthly = 0;
  let chosenMonthly = 0;
  let potential = 0;
  for (const l of lines) {
    if (l.currentMonthly === null || l.chosenMonthly === null || l.unitMismatch) continue;
    counted++;
    currentMonthly += l.currentMonthly;
    chosenMonthly += l.chosenMonthly;
    potential += l.potentialMonthlySaving ?? 0;
  }
  const monthlySaving = r2(currentMonthly - chosenMonthly);
  return {
    counted,
    skipped: lines.length - counted,
    currentMonthly: r2(currentMonthly),
    chosenMonthly: r2(chosenMonthly),
    monthlySaving,
    yearlySaving: r2(monthlySaving * 12),
    potentialMonthlySaving: r2(potential),
    potentialYearlySaving: r2(potential * 12),
  };
}
