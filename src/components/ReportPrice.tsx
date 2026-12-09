import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { REPORT_STORES, type ReportStore } from "../lib/priceReports";
import type { Product } from "../lib/shardTypes";
import { priceStore } from "../lib/useReports";

/** "Bought this recently? Share the price you paid." Kept on this device only. */
export function ReportPrice({ product, onClose }: { product: Product; onClose: () => void }) {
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

  const unit = product.unitType === "ml" || product.unitType === "g" ? product.unitType : `${product.unitType}s`;

  return (
    <dialog ref={dialog} className="report-dialog" aria-labelledby={`${id}-t`} onClose={onClose} onCancel={onClose} data-testid="report-dialog">
      <form onSubmit={(e) => void submit(e)} noValidate>
        <h2 id={`${id}-t`}>What did you pay?</h2>
        <p className="small muted">
          {product.name}. Saved only on this device, to compare later. Nothing is sent anywhere.
        </p>
        <label className="field" htmlFor={`${id}-s`}>
          Where you bought it
          <select id={`${id}-s`} value={store} onChange={(e) => setStore(e.target.value as ReportStore)}>
            {REPORT_STORES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <div className="grid two">
          <label className="field" htmlFor={`${id}-p`}>
            Price paid (₹)
            <input id={`${id}-p`} type="number" inputMode="decimal" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} required />
          </label>
          <label className="field" htmlFor={`${id}-n`}>
            {unit} in that pack
            <input id={`${id}-n`} type="number" inputMode="numeric" min="1" step="1" value={pack} onChange={(e) => setPack(e.target.value)} required />
          </label>
        </div>
        <label className="field" htmlFor={`${id}-c`}>
          City or PIN code <small>(optional)</small>
          <input id={`${id}-c`} value={place} onChange={(e) => setPlace(e.target.value)} maxLength={40} autoComplete="off" />
        </label>
        {error && <p role="alert" className="form-error" data-testid="report-error">{error}</p>}
        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn" type="submit" data-testid="report-save">Save price</button>
          <button className="btn secondary" type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </dialog>
  );
}
