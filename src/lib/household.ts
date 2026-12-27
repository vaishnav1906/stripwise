// "My medicines": what the household spends a month, and what it could save, medicine by medicine.
// Same rule as everywhere else: a saving is only worked out when both prices are per the SAME unit.
import type { PackUnit } from "./types";

/** "generic" is the cheapest of Jan Aushadhi and the generic chains; "janaushadhi" is offered beside it when a chain is
 *  cheaper, so the official medicine never disappears from the list */
export type Choice = "current" | "brand" | "generic" | "janaushadhi";

export type PricePoint = { name: string; unitPrice: number; unitType: PackUnit; label?: string; /** "2022-11": when a listed price is from; none for a price the person typed */ month?: string };

export type HouseholdInput = {
  /** What is taken today: the person's own price if they gave one, else the listed price */
  current: PricePoint | null;
  /** The cheapest exact-equivalent brand (tier 2) */
  brand: PricePoint | null;
  /** The cheapest Jan Aushadhi or generic-chain equivalent (tier 3) */
  generic: PricePoint | null;
  /** The cheapest Jan Aushadhi equivalent, when a generic chain is cheaper still */
  janAushadhi?: PricePoint | null;
  unitsPerMonth: number | null;
  choice: Choice;
  /** NTI or modified-release: no switch is suggested, so it adds nothing to the "could save" figure */
  careful?: boolean;
  /** The amount is above the one a saving may be shown for (lib/amount.ts): only the cost is worked out */
  noSaving?: boolean;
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

const chosenOf = (i: HouseholdInput) => (i.noSaving ? i.current : i.choice === "brand" ? i.brand : i.choice === "generic" ? i.generic : i.choice === "janaushadhi" ? (i.janAushadhi ?? null) : i.current);

/** The cheapest option priced in the same unit as what is taken now */
const cheapestOf = ({ brand, generic, current }: HouseholdInput) =>
  [brand, generic].filter((p): p is PricePoint => Boolean(p && current && p.unitType === current.unitType)).sort((a, b) => a.unitPrice - b.unitPrice)[0];

/** The months of the listed prices behind the savings shown ("2022-11", "2026-12"), oldest first: the claim names them */
export function claimMonths(inputs: HouseholdInput[]): string[] {
  const months = new Set<string>();
  for (const i of inputs) {
    const line = householdLine(i);
    if (line.currentMonthly === null || line.chosenMonthly === null || line.unitMismatch) continue;
    const used: (PricePoint | null | undefined)[] = [];
    if (line.monthlySaving) used.push(i.current, chosenOf(i));
    if (line.potentialMonthlySaving) used.push(i.current, cheapestOf(i));
    for (const p of used) if (p?.month) months.add(p.month);
  }
  return [...months].sort();
}

export function householdLine(input: HouseholdInput): HouseholdLine {
  const { current, unitsPerMonth: units } = input;
  const chosen = chosenOf(input);
  const monthly = (p: PricePoint | null) => (p && units ? r2(p.unitPrice * units) : null);
  const currentMonthly = monthly(current);
  const chosenMonthly = monthly(chosen);
  const unitMismatch = Boolean(current && chosen && current.unitType !== chosen.unitType);

  let monthlySaving: number | null = null;
  if (currentMonthly !== null && chosenMonthly !== null && !unitMismatch) monthlySaving = r2(currentMonthly - chosenMonthly);

  const cheapest = cheapestOf(input);
  const potential = !input.careful && !input.noSaving && currentMonthly !== null && cheapest && units ? r2(Math.max(0, currentMonthly - cheapest.unitPrice * units)) : null;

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
