import { AlertTriangle, Check, ListPlus } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { FormBadge } from "../components/FormBadge";
import { HeldNote } from "../components/HeldNote";
import { LoadFailed } from "../components/LoadFailed";
import { TierView, mixedDates, priceStatusText, sourceLabel } from "../components/TierView";
import { AdviceNote } from "../components/AdviceNote";
import { shardOf } from "../lib/canonical";
import { compareGroup } from "../lib/compare";
import { unitName, useT } from "../lib/i18n";
import { packText } from "../lib/localText";
import { pmbiAsOf } from "../lib/data";
import { rupees, rupeesPerUnit } from "../lib/money";
import { addToList } from "../lib/myList";
import { ingredientsFromDescriptor } from "../lib/pharmacistCard";
import { priceMonth } from "../lib/priceStatus";
import { shards } from "../lib/shards";
import { monthLabel } from "../lib/sources";
import { useAsync } from "../lib/useAsync";
import { useMyList } from "../lib/useMyList";
import { useTitle } from "../lib/useTitle";
import NotFound from "./NotFound";

/** No such product: either it is on hold, which the page says, or the address is wrong */
function Missing({ id }: { id: string }) {
  const t = useT();
  const held = useAsync(() => shards.heldName(id), [id]);
  if (held.loading) return <p className="muted" role="status">{t("common.loading")}</p>;
  if (!held.data) return <NotFound what="medicine" />;
  return (
    <div className="stack" data-testid="held-page">
      <p className="small"><Link to="/">← {t("nav.search")}</Link></p>
      <h1>{held.data}</h1>
      <HeldNote names={[held.data]} />
    </div>
  );
}

/** One brand (or chain product) and everything with exactly the same composition, in three tiers. */
export default function ProductPage() {
  const { shard = "", id = "" } = useParams();
  const t = useT();
  const state = useAsync(() => shards.product(id, shard), [id, shard]);
  const found = state.data;
  useTitle(found ? found.product.name : state.loading ? t("common.loading") : t("product.notFoundTitle"));
  const list = useMyList();

  if (state.loading && !found) {
    return (
      <div className="skeleton-page" role="status" aria-label={t("common.loadingLabel")} data-testid="loading">
        <div className="skeleton title" />
        <div className="skeleton short" />
        <div className="skeleton block" />
        <div className="skeleton" />
        <div className="skeleton" />
      </div>
    );
  }
  if (state.error) {
    return (
      <LoadFailed text={navigator.onLine ? t("product.loadError") : t("product.loadErrorOffline")} onRetry={state.retry} testId="product-failed" />
    );
  }
  if (!found) return <Missing id={id} />;

  const { product, group } = found;
  const inList = list.some((i) => i.id === product.id);
  const unit = unitName(t.lang, product.unitType);
  // the headline saving: only when no caution applies (the engine returns no "best" for NTI / modified release)
  const c = compareGroup(group, product.id);
  const best = [...c.tier3.janAushadhi, ...c.tier3.chains, ...c.tier2].find((a) => a.product.id === c.bestSavingId) ?? null;
  // a cheaper price further down that carries a warning (possible data error) is why the headline isn't the first card
  const cheaperFlagged = Boolean(
    best?.product.unitPrice != null &&
      [...c.tier2, ...c.tier3.janAushadhi, ...c.tier3.chains].some((a) => (a.unusuallyCheap || a.conflictRange) && a.product.unitPrice !== null && a.product.unitPrice < best.product.unitPrice!),
  );

  // how old the figure is, right beside it: most are two prices of 2022
  const month = priceMonth(product, pmbiAsOf()) ?? "";
  const savingDate = best && (mixedDates(t, product, best.product) ?? t("product.savingDate", { month: monthLabel(month, t.lang) }));

  return (
    <div className="stack" data-testid="product-page">
      <p className="small"><Link to="/">← {t("nav.search")}</Link></p>

      <header className="product-head">
        <div>
          <h1>{product.name}</h1>
          <div className="meta">
            <FormBadge form={group.form} release={group.release} />
            {product.manufacturer && <span>{product.manufacturer}</span>}
            {product.source === "chain" && <span className="chip brand">{t("tiers.chainGeneric", { chain: product.chain ?? "" })}</span>}
          </div>
          <p className="small" style={{ margin: "10px 0 0" }}>{ingredientsFromDescriptor(group.descriptor).join(" + ")}</p>
        </div>
        <div className="product-price">
          {product.unitPrice !== null ? (
            <>
              <span className="figure">{rupeesPerUnit(product.unitPrice)}</span>
              <span className="small">/ {unit} · {rupees(product.mrp)} {t("tiers.for", { price: "", pack: packText(t.lang, product.unitSize) }).trim()}</span>
            </>
          ) : (
            <span className="small">{t("tiers.noListed")}</span>
          )}
          <div className="source">{sourceLabel(t, product)}</div>
        </div>
      </header>

      {(c.refWarning.unusuallyCheap || c.refWarning.conflictRange) && (
        <div className="callout warn" role="note" data-testid="own-price-warning">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{t("list.unusualPrice")}</span>
        </div>
      )}

      {c.refWarning.unusuallyHigh && (
        <div className="callout warn" role="note" data-testid="own-price-high">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{t("product.unusualHigh")}</span>
        </div>
      )}

      {best && best.savingPercent !== null && best.product.unitPrice !== null && (
        <section className="best-deal" data-testid="best-deal">
          {/* a saving is a claim: shown as it is, never animated from 0 */}
          <span className="figure" data-testid="saving-percent">{best.savingPercent}%</span>
          {/* one text column beside the figure: however many lines are added, none can slip into the figure's column */}
          <div className="best-deal-text">
          <p><strong>{t("product.less", { unit })}</strong> <span data-testid="saving-date">{savingDate}</span></p>
          <AdviceNote />
          <p className="small">
            {t("product.bestWith", { name: best.product.name, price: rupeesPerUnit(best.product.unitPrice), unit })} {t("product.allBelow")}
            {cheaperFlagged && <> {t("product.cheaperFlagged")}</>}
          </p>
          <p className="small muted" data-testid="price-basis">
            {t("product.priceBasis", { refName: product.name, refStatus: priceStatusText(t, product), bestName: best.product.name, bestStatus: priceStatusText(t, best.product) })}
          </p>
          </div>
        </section>
      )}

      <div className="row">
        {inList ? (
          <>
            <span className="chip brand"><Check size={14} aria-hidden="true" /> {t("med.inList")}</span>
            <Link className="btn secondary small" to="/list">{t("med.viewList")}</Link>
          </>
        ) : (
          <button className="btn secondary small" type="button" onClick={() => addToList(product.id, shardOf(group.key))} data-testid="add-to-list">
            <ListPlus size={16} aria-hidden="true" /> {t("check.add")}
          </button>
        )}
      </div>

      <TierView group={group} referenceId={product.id} />
    </div>
  );
}
