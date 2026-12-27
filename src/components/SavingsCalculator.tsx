import { unitName, unitNames, useT } from "../lib/i18n";
import { useId } from "react";
import { packKind, typedNumber, usablePerDay } from "../lib/amount";
import { savings } from "../lib/money";
import type { Medicine } from "../lib/types";
import { AmountCheck } from "./AmountCheck";
import { NumberField } from "./NumberField";
import { SavingsSummary } from "./SavingsSummary";

export type CalcValues = { price: string; qty: string; perDay: string; /** a high daily amount the person confirmed */ okPerDay?: number };

export function SavingsCalculator({ m, values, onChange }: { m: Medicine; values: CalcValues; onChange: (v: CalcValues) => void }) {
  const id = useId();
  const unit = m.packUnit;
  const result =
    m.perUnit !== null
      ? savings({ yourPrice: typedNumber(values.price) ?? NaN, yourQty: typedNumber(values.qty, packKind(unit)) ?? NaN, officialPerUnit: m.perUnit, perDay: usablePerDay(values, unit) })
      : null;

  const t = useT();
  const unitWord = unitName(t.lang, unit);
  const set = (k: keyof CalcValues) => (text: string) => onChange({ ...values, [k]: text });

  return (
    <section className="card" aria-labelledby={`${id}-t`} data-testid="calculator">
      <h2 id={`${id}-t`}>{t("calc.title")}</h2>
      <p className="muted small">{t("calc.intro", { unit: unitWord })}</p>
      <div className="grid two">
        <NumberField id={`${id}-p`} label={t("calc.price")} inputMode="decimal" min="0" step="0.01" value={values.price} onChange={set("price")} placeholder="e.g. 30" />
        <NumberField id={`${id}-q`} label={t("calc.inPack", { unit: unitNames(t.lang, unit) })} kind={packKind(unit)} inputMode="decimal" min="1" step={packKind(unit) === "whole" ? "1" : "any"} value={values.qty} onChange={set("qty")} placeholder="e.g. 10" />
        <NumberField id={`${id}-d`} label={<>{t("calc.perDay", { unit: unitNames(t.lang, unit) })} <small>{t("check.perDayHelp")}</small></>} inputMode="decimal" min="0" step="0.5" value={values.perDay} onChange={set("perDay")} placeholder="e.g. 2" />
      </div>
      <div style={{ marginTop: 14 }}>
        <AmountCheck perDay={typedNumber(values.perDay)} unit={unit} confirmed={values.okPerDay} onConfirm={(okPerDay) => onChange({ ...values, okPerDay })} unitPrice={(typedNumber(values.price) ?? NaN) / (typedNumber(values.qty, packKind(unit)) ?? NaN)} />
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
