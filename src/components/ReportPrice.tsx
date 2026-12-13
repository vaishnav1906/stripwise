import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { unitName, useT } from "../lib/i18n";
import { REPORT_STORES, type ReportStore } from "../lib/priceReports";
import type { Product } from "../lib/shardTypes";
import { priceStore } from "../lib/useReports";

/** The checker's messages (in English from priceReports), as translation keys. */
const ERROR_KEYS: Record<string, string> = {
  "Choose where you bought it.": "report.errStore",
  "Enter the price you paid, more than ₹0.": "report.errPrice",
  "Enter how many tablets (or ml) were in the pack.": "report.errPack",
  "That's more than 15% above the printed MRP. Please check the price and pack size.": "report.errHigh",
  "That's less than 5% of the MRP. Please check the price and pack size.": "report.errLow",
  "Enter a 6-digit PIN code or a city name, or leave it empty.": "report.errPlace",
};

/** Store names are brands, except these two words. */
const STORE_KEYS: Partial<Record<ReportStore, string>> = { "Local Chemist": "report.storeLocal", Other: "report.storeOther" };

/** "Bought this recently? Share the price you paid." Kept on this device only. */
export function ReportPrice({ product, onClose }: { product: Product; onClose: () => void }) {
  const t = useT();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [store, setStore] = useState<ReportStore>("Local Chemist");
  const [pack, setPack] = useState(String(product.unitCount));
  const [price, setPrice] = useState("");
  const [place, setPlace] = useState("");
  const [error, setError] = useState("");

  // open as a modal once mounted; unmounting removes it (calling close() here would fire onClose and unmount it twice)
  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal?.();
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const result = await priceStore().add(
      { sku_id: product.id, brand_name: product.name, store_name: store, pack_size: Number(pack), price_paid_inr: Number(price), city_or_pincode: place || undefined },
      product.unitPrice,
    );
    if (!result.ok) return setError(result.error);
    onClose();
  };

  const unit =
    t.lang !== "en" ? unitName(t.lang, product.unitType) : product.unitType === "ml" || product.unitType === "g" ? product.unitType : `${product.unitType}s`;

  return (
    <dialog ref={dialog} className="report-dialog" aria-labelledby={`${id}-t`} onClose={onClose} onCancel={onClose} data-testid="report-dialog">
      <form onSubmit={(e) => void submit(e)} noValidate>
        <h2 id={`${id}-t`}>{t("report.title")}</h2>
        <p className="small muted">{t("report.note", { name: product.name })}</p>
        <label className="field" htmlFor={`${id}-s`}>
          {t("report.where")}
          <select id={`${id}-s`} value={store} onChange={(e) => setStore(e.target.value as ReportStore)}>
            {REPORT_STORES.map((s) => <option key={s} value={s}>{STORE_KEYS[s] ? t(STORE_KEYS[s]) : s}</option>)}
          </select>
        </label>
        <div className="grid two">
          <label className="field" htmlFor={`${id}-p`}>
            {t("report.price")}
            <input id={`${id}-p`} type="number" inputMode="decimal" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} required />
          </label>
          <label className="field" htmlFor={`${id}-n`}>
            {t("list.unitsInPack", { unit })}
            <input id={`${id}-n`} type="number" inputMode="numeric" min="1" step="1" value={pack} onChange={(e) => setPack(e.target.value)} required />
          </label>
        </div>
        <label className="field" htmlFor={`${id}-c`}>
          {t("report.place")} <small>{t("list.optional")}</small>
          <input id={`${id}-c`} value={place} onChange={(e) => setPlace(e.target.value)} maxLength={40} autoComplete="off" />
        </label>
        {error && <p role="alert" className="form-error" data-testid="report-error">{ERROR_KEYS[error] ? t(ERROR_KEYS[error]) : error}</p>}
        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn" type="submit" data-testid="report-save">{t("report.save")}</button>
          <button className="btn secondary" type="button" onClick={onClose}>{t("report.cancel")}</button>
        </div>
      </form>
    </dialog>
  );
}
