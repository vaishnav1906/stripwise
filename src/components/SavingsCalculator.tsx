import { useId } from "react";
import { savings } from "../lib/money";
import type { Medicine } from "../lib/types";
import { SavingsSummary } from "./SavingsSummary";

export type CalcValues = { price: string; qty: string; perDay: string };

const num = (s: string) => (s.trim() === "" ? NaN : Number(s));

export function SavingsCalculator({ m, values, onChange }: { m: Medicine; values: CalcValues; onChange: (v: CalcValues) => void }) {
  const id = useId();
  const unit = m.packUnit;
  const result =
    m.perUnit !== null
      ? savings({ yourPrice: num(values.price), yourQty: num(values.qty), officialPerUnit: m.perUnit, perDay: num(values.perDay) })
      : null;

  const set = (k: keyof CalcValues) => (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...values, [k]: e.target.value });

  return (
    <section className="card" aria-labelledby={`${id}-t`} data-testid="calculator">
      <h2 id={`${id}-t`}>Compare with what you pay</h2>
      <p className="muted small">The price and the pack size are printed on your strip or box. We compare per {unit}, so pack sizes don't matter.</p>
      <div className="grid two">
        <label className="field" htmlFor={`${id}-p`}>
          Price you pay for the pack (₹)
          <input id={`${id}-p`} type="number" inputMode="decimal" min="0" step="0.01" value={values.price} onChange={set("price")} placeholder="e.g. 30" />
        </label>
        <label className="field" htmlFor={`${id}-q`}>
          {unit === "ml" || unit === "g" ? `${unit} in your pack` : `${unit}s in your pack`}
          <input id={`${id}-q`} type="number" inputMode="numeric" min="1" step="1" value={values.qty} onChange={set("qty")} placeholder="e.g. 10" />
        </label>
        <label className="field" htmlFor={`${id}-d`}>
          {unit}s per day <small>(optional, for a monthly figure)</small>
          <input id={`${id}-d`} type="number" inputMode="decimal" min="0" step="0.5" value={values.perDay} onChange={set("perDay")} placeholder="e.g. 2" />
        </label>
      </div>
      <div style={{ marginTop: 14 }} aria-live="polite">
        {m.perUnit === null ? (
          <p className="muted">There is no official price for this one yet, so there is nothing to compare.</p>
        ) : result ? (
          <SavingsSummary s={result} unit={unit} officialPerUnit={m.perUnit} />
        ) : (
          <p className="muted">Enter your price and pack size to see the difference.</p>
        )}
      </div>
      <p className="small muted" style={{ marginBottom: 0 }}>
        The official price is the Jan Aushadhi MRP, for Jan Aushadhi Kendras. Ask there or at your pharmacy, and ask your doctor or
        pharmacist before switching.
      </p>
    </section>
  );
}
