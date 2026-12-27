import { AlertTriangle, Info } from "lucide-react";
import { ASK_ABOVE_PER_DAY, mustConfirm } from "../lib/amount";
import { useT } from "../lib/i18n";
import { rupees } from "../lib/money";
import type { PackUnit } from "../lib/types";

const text = (n: number) => String(Math.round(n * 100) / 100);

/** "That comes to 100 a day. Is that right?" before any monthly figure uses the amount (see lib/amount.ts). Once
 *  confirmed, it says that the app hasn't judged the amount and shows no saving for it, only the cost: `unitPrice` is
 *  what the person pays for one, where the page doesn't show the monthly cost itself. */
export function AmountCheck({ perDay, unit, confirmed, onConfirm, unitPrice }: { unitPrice?: number; perDay: number | null | undefined; unit: PackUnit; confirmed?: number | null; onConfirm: (perDay: number) => void }) {
  const t = useT();
  if (perDay == null || !mustConfirm(perDay, unit)) return null;
  if (!mustConfirm(perDay, unit, confirmed)) {
    return (
      <p className="small warn-text amount-confirmed" role="note" data-testid="amount-confirmed">
        <Info size={14} aria-hidden="true" /> {t("amount.confirmed", { n: text(perDay), max: ASK_ABOVE_PER_DAY })}
        {unitPrice !== undefined && Number.isFinite(unitPrice) && unitPrice > 0 && <> {t("amount.cost", { amount: rupees(unitPrice * perDay * 30) })} {t("common.monthNote")}</>}
      </p>
    );
  }
  return (
    <div className="callout warn" role="alert" data-testid="amount-check" data-limit={ASK_ABOVE_PER_DAY}>
      <AlertTriangle size={20} aria-hidden="true" />
      <div>
        <p style={{ margin: 0 }}><strong>{t("amount.ask", { n: text(perDay) })}</strong> {t("amount.askText")}</p>
        <button className="btn secondary small" type="button" style={{ marginTop: 10 }} onClick={() => onConfirm(perDay)} data-testid="amount-yes">
          {t("amount.yes", { n: text(perDay) })}
        </button>
      </div>
    </div>
  );
}
