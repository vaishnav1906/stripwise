import { unitName, useT } from "../lib/i18n";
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

  const t = useT();
  const unitWord = unitName(t.lang, unit);
  const set = (k: keyof CalcValues) => (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...values, [k]: e.target.value });

  return (
    <section className="card" aria-labelledby={`${id}-t`} data-testid="calculator">
      <h2 id={`${id}-t`}>{t("calc.title")}</h2>
      <p className="muted small">{t("calc.intro", { unit: unitWord })}</p>
      <div className="grid two">
        <label className="field" htmlFor={`${id}-p`}>
          {t("calc.price")}
          <input id={`${id}-p`} type="number" inputMode="decimal" min="0" step="0.01" value={values.price} onChange={set("price")} placeholder="e.g. 30" />
        </label>
        <label className="field" htmlFor={`${id}-q`}>
          {t("calc.inPack", { unit: unitWord })}
          <input id={`${id}-q`} type="number" inputMode="numeric" min="1" step="1" value={values.qty} onChange={set("qty")} placeholder="e.g. 10" />
        </label>
        <label className="field" htmlFor={`${id}-d`}>
          {t("calc.perDay", { unit: unitWord })} <small>{t("check.perDayHelp")}</small>
          <input id={`${id}-d`} type="number" inputMode="decimal" min="0" step="0.5" value={values.perDay} onChange={set("perDay")} placeholder="e.g. 2" />
        </label>
      </div>
      <div style={{ marginTop: 14 }} aria-live="polite">
        {m.perUnit === null ? (
          <p className="muted">{t("calc.noPrice")}</p>
        ) : result ? (
          <SavingsSummary s={result} unit={unit} officialPerUnit={m.perUnit} />
        ) : (
          <p className="muted">{t("calc.enter")}</p>
        )}
      </div>
      <p className="small muted" style={{ marginBottom: 0 }}>
        {t("calc.footer")}
      </p>
    </section>
  );
}
