import { unitName, useT } from "../lib/i18n";
import { rupees, rupeesPerUnit, type Savings } from "../lib/money";
import { asOfText } from "../lib/data";
import { AdviceNote } from "./AdviceNote";

/** Says what the comparison means in plain words: per tablet, then per month and year when a daily dose is known. */
export function SavingsSummary({ s, unit, officialPerUnit }: { s: Savings; unit: string; officialPerUnit: number }) {
  const t = useT();
  const u = unitName(t.lang, unit);
  if (s.kind === "none") {
    return (
      <div className="callout ok" data-testid="savings-result" role="status">
        <span>
          {t("sum.none", { you: rupeesPerUnit(s.yourPerUnit), official: rupeesPerUnit(officialPerUnit), unit: u })}
        </span>
      </div>
    );
  }
  return (
    <div className="stat" data-testid="savings-result" role="status">
      <div className="big">{t("sum.less", { amount: rupeesPerUnit(s.perUnit), unit: u, percent: s.percent })}</div>
      <p className="small" style={{ margin: 0 }} data-testid="saving-date">{t("sum.priceDate", { date: asOfText(t.lang) })}</p>
      <p className="small" style={{ margin: "6px 0 0" }}>
        {t("sum.youPay", { you: rupeesPerUnit(s.yourPerUnit), official: rupeesPerUnit(officialPerUnit), unit: u })}
        {s.perMonth !== null && (
          <>
            {" "}
            {t("sum.month", { month: rupees(s.perMonth), year: rupees(s.perYear ?? 0) })} {t("common.monthNote")}
          </>
        )}{" "}
        {t("sum.footer")}
      </p>
      <AdviceNote />
    </div>
  );
}
