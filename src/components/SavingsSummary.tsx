import { rupees, rupeesShort, type Savings } from "../lib/money";

/** Says what the comparison means in plain words: per tablet, then per month and year when a daily dose is known. */
export function SavingsSummary({ s, unit, officialPerUnit }: { s: Savings; unit: string; officialPerUnit: number }) {
  if (s.kind === "none") {
    return (
      <div className="callout ok" data-testid="savings-result" role="status">
        <span>
          You already pay about {rupeesShort(s.yourPerUnit)} per {unit}, the same as or less than the official generic
          ({rupeesShort(officialPerUnit)} per {unit}). Nothing to save here.
        </span>
      </div>
    );
  }
  return (
    <div className="stat" data-testid="savings-result" role="status">
      <div className="big">Save {rupeesShort(s.perUnit)} per {unit} ({s.percent}%)</div>
      <p className="small" style={{ margin: "6px 0 0" }}>
        You pay about {rupeesShort(s.yourPerUnit)} per {unit}. The official generic costs {rupeesShort(officialPerUnit)} per {unit}.
        {s.perMonth !== null && (
          <>
            {" "}
            That is <strong>{rupees(s.perMonth)} a month</strong> ({rupees(s.perYear ?? 0)} a year) at your daily amount.
          </>
        )}
      </p>
    </div>
  );
}
