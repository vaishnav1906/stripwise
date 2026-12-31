// The 3-tier comparison on screen. Safety rules carried over from the engine:
//   - no saving is ever shown between different units (it shows each unit price instead);
//   - NTI and modified-release medicines get a caution banner and no "best saving" badge;
//   - every price says where it comes from and when.
import { AlertTriangle, BadgeCheck, ExternalLink, MapPin, MessageSquarePlus, Store } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { compareGroup, type Alternative, type Comparison } from "../lib/compare";
import type { ReleaseLabel } from "../lib/releaseLabel";
import { asOfText } from "../lib/data";
import { rupees, rupeesPerUnit } from "../lib/money";
import { aggregate } from "../lib/priceReports";
import { shardOf } from "../lib/canonical";
import type { Product, ProductGroup } from "../lib/shardTypes";
import { BRANDS_CREDIT, monthLabel } from "../lib/sources";
import { useReports } from "../lib/useReports";
import { unitName, useT, type Lang } from "../lib/i18n";
import { packText } from "../lib/localText";
import { comparisonSpeech } from "../lib/speech";
import { ListenButton } from "./ListenButton";
import { AdviceNote } from "./AdviceNote";
import { FormBadge } from "./FormBadge";
import { PharmacistCardButton } from "./PharmacistCard";
import { ingredientsFromDescriptor } from "../lib/pharmacistCard";
import { ReportPrice } from "./ReportPrice";
import { ScheduleNote, saltsFromDescriptor } from "./ScheduleNote";
import { CourtNote, ReviewNote } from "./BannedWarning";
import { scheduleFor } from "../lib/schedules";
import { priceMonth, priceStatus } from "../lib/priceStatus";
import { pmbiAsOf } from "../lib/data";

const unitWord = (p: Product) => p.unitType;

export function sourceLabel(t: ReturnType<typeof useT>, p: Product): string {
  if (p.source === "pmbi") return t("source.pmbi", { date: asOfText(t.lang) });
  if (p.checkedAsOf) return t("source.checked", { month: monthLabel(p.checkedAsOf, t.lang) });
  return t("source.listedMrp", { month: monthLabel(BRANDS_CREDIT.asOf, t.lang) });
}

/** "Historical, unverified price (Nov 2022) · not today's shop price", in the reader's language */
export function priceStatusText(t: ReturnType<typeof useT>, p: Product): string {
  return t(`price.${priceStatus(p)}`, { month: monthLabel(priceMonth(p, pmbiAsOf()) ?? "", t.lang) });
}

/** What to say when two prices compared are from different months, else null */
export function mixedDates(t: ReturnType<typeof useT>, ref: Product, other: Product): string | null {
  const [a, b] = [ref, other].map((p) => priceMonth(p, pmbiAsOf()) ?? "");
  return a === b ? null : t("saving.mixedDates", { a: monthLabel(a, t.lang), b: monthLabel(b, t.lang) });
}

/** What kind of price this is: official and current, hand-checked, historical (not today's), or none */
function PriceStatusChip({ p }: { p: Product }) {
  const t = useT();
  const st = priceStatus(p);
  return (
    <span className={`small price-status ps-${st}`} data-testid="price-status" data-status={st}>
      {priceStatusText(t, p)}
    </span>
  );
}

function Saving({ a, refProduct, badge, noClaim }: { a: Alternative; refProduct: Product | null; badge: boolean; noClaim: boolean }) {
  const t = useT();
  if (!refProduct) return null;
  const u = (p: Product) => unitName(t.lang, unitWord(p));
  if (!a.comparable) {
    return (
      <p className="small muted" data-testid="no-comparison">
        {t("saving.notCompared", { unit: u(a.product), refUnit: u(refProduct) })}
      </p>
    );
  }
  // this medicine's own listed price is unusually high: "98% less" than a price that may be wrong is not a saving
  if (a.savingPerUnit === null || (noClaim && a.savingPerUnit > 0)) return null;
  if (a.savingPerUnit <= 0) {
    return <p className="small muted">{a.savingPerUnit === 0 ? t("saving.same") : t("saving.more", { amount: rupeesPerUnit(-a.savingPerUnit), unit: u(a.product) })}</p>;
  }
  const mixed = mixedDates(t, refProduct, a.product);
  return (
    <p className="small saving" data-testid="saving">
      {badge && (
        <span className="chip ok-chip" data-testid="best-saving">
          <BadgeCheck size={14} aria-hidden="true" /> {t("saving.best")}
        </span>
      )}{" "}
      {t("saving.save", { amount: rupeesPerUnit(a.savingPerUnit), unit: u(a.product), percent: a.savingPercent ?? 0, name: refProduct.name })}
      {a.savingPerMonth !== null && <> · {t("saving.month", { amount: rupees(a.savingPerMonth) })}</>}
      {mixed && <span className="muted" data-testid="mixed-dates"> {mixed}</span>}
    </p>
  );
}

function Community({ productId }: { productId: string }) {
  const t = useT();
  const reports = useReports();
  const agg = aggregate(reports, productId);
  if (agg.length === 0) return null;
  const best = [...agg].sort((a, b) => a.medianUnitPrice - b.medianUnitPrice)[0];
  return (
    <p className="small" data-testid="community-price">
      {t("tiers.reported", { price: rupeesPerUnit(best.medianUnitPrice), store: best.store, count: best.count })}
    </p>
  );
}

/** "Report price paid" names its product for screen readers: a page can hold 55 of these buttons. The maker is added, and
 *  the pack too where one maker lists the same name twice. */
export function reportName(p: Product, all: Product[], lang: Lang = "en"): string {
  const twins = all.filter((x) => x.name === p.name && x.manufacturer === p.manufacturer);
  return [p.name, p.manufacturer, twins.length > 1 ? packText(lang, p.unitSize) : ""].filter(Boolean).join(", ");
}

function ReportButton({ p, all, onReport }: { p: Product; all: Product[]; onReport: (p: Product) => void }) {
  const t = useT();
  return (
    <button className="linklike small" type="button" onClick={() => onReport(p)} data-testid="report-open">
      <MessageSquarePlus size={14} aria-hidden="true" /> {t("tiers.report")}
      <span className="sr-only">: {reportName(p, all, t.lang)}</span>
    </button>
  );
}

function ProductCard({ a, all, comparison, shard, onReport, refProduct, index = 0 }: { a: Alternative; all: Product[]; comparison: Comparison; shard: string; onReport: (p: Product) => void; refProduct: Product | null; index?: number }) {
  const p = a.product;
  const t = useT();
  return (
    <li className="tier-card" data-testid="tier-item" data-id={p.id} data-unit-price={p.unitPrice ?? ""} style={{ "--i": index } as React.CSSProperties}>
      <div className="tier-main">
        <h3>
          {p.source === "pmbi" ? <Link to={`/m/${p.id}`}>{p.name}</Link> : <Link to={`/p/${shard}/${p.id}`}>{p.name}</Link>}
          {a.otherLabel && (
            <> <span className="chip" data-testid="release-label">{a.otherLabel === "none" ? t("tiers.labelNone") : a.otherLabel}</span></>
          )}
        </h3>
        <p className="small muted maker">
          {p.source === "pmbi" ? t("tiers.janAushadhi") : p.source === "chain" ? t("tiers.chainGeneric", { chain: p.chain ?? "" }) : p.manufacturer}
          {p.drugCode ? <span className="drug-code" data-testid="drug-code">{t("tiers.drugCode", { code: p.drugCode })}</span> : null}
        </p>
        <Saving a={a} refProduct={refProduct} badge={comparison.bestSavingId === p.id} noClaim={Boolean(comparison.refWarning.unusuallyHigh)} />
        {/* beside the price itself, not the saving: a wrong price is wrong whether or not it is cheaper than this one */}
        {a.unusuallyCheap && <p className="small warn-text" style={{ margin: "2px 0 0" }} data-testid="unusual-price">{t("saving.unusual")}</p>}
        {a.unusuallyHigh && <p className="small warn-text" style={{ margin: "2px 0 0" }} data-testid="unusual-high">{t("saving.unusualHigh")}</p>}
        <Community productId={p.id} />
        <ReportButton p={p} all={all} onReport={onReport} />
      </div>
      <div className="price-col">
        {p.unitPrice !== null ? (
          <>
            <span className="figure unit-figure">{rupeesPerUnit(p.unitPrice)}</span>
            <span className="small muted">/ {unitName(t.lang, unitWord(p))}</span>
          </>
        ) : (
          <span className="small muted">{t("tiers.noListed")}</span>
        )}
        {p.mrp > 0 && <span className="small muted pack">{t("tiers.for", { price: rupees(p.mrp), pack: packText(t.lang, p.unitSize) })}</span>}
        <span className="source">{sourceLabel(t, p)}</span>
        <PriceStatusChip p={p} />
        {a.conflictRange && (
          <span className="small warn-text" data-testid="price-conflict">
            {t("price.conflict", { low: rupees(a.conflictRange[0]), high: rupees(a.conflictRange[1]) })}
          </span>
        )}
      </div>
    </li>
  );
}

/** Brands listed before "Show all" */
const SHOWN = 50;

export function TierView({ group, referenceId, perDay, releaseLabel }: { group: ProductGroup; referenceId: string | null; perDay?: number; releaseLabel?: ReleaseLabel | null }) {
  const t = useT();
  const [establishedOnly, setEstablishedOnly] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [reporting, setReporting] = useState<Product | null>(null);
  const reports = useReports();
  const shard = shardOf(group.key);
  const ref = referenceId ? (group.products.find((p) => p.id === referenceId) ?? null) : null;
  const community = ref ? aggregate(reports, ref.id) : [];
  const c = compareGroup(group, referenceId, { establishedOnly, perDay, mrpAsOf: ref ? sourceLabel(t, ref) : undefined, community, releaseLabel });
  // how many brands there are before the "established makers" filter, so the filter says what it left out
  const allBrands = establishedOnly ? compareGroup(group, referenceId, { releaseLabel }).tier2.length : 0;
  // prescription-only medicines (Schedule H, H1, X, injections) are never linked to online sellers: only the printed MRP
  // and nearby pharmacies are shown for them
  const sched = scheduleFor(saltsFromDescriptor(group.descriptor), group.form);
  const rxOnly = sched.kind === "injection" || (sched.kind === "scheduled" && sched.schedule !== "G");
  // no online sellers for prescription-only medicines, nor for a composition a category ban may cover, one before the
  // courts, one that appears to belong to a group on the schedules, or one whose brand only a doctor should change
  // its status is still being settled (the courts, or a category ban): the page warns, so it never says where to buy it
  const unsettled = Boolean(c.review || c.court);
  const noShops = rxOnly || c.review || c.court || c.caution.text || (sched.kind === "unlisted" && sched.group);
  const stores = c.tier1 ? c.tier1.stores.filter((s) => !noShops || !s.url) : [];
  const anyAlternatives = c.tier2.length + c.tier3.janAushadhi.length + c.tier3.chains.length > 0;
  const anyUnusual = Boolean(c.refWarning.unusuallyCheap) || [...c.tier2, ...c.otherRelease].some((a) => a.unusuallyCheap);
  const anyHigh = Boolean(c.refWarning.unusuallyHigh) || [...c.tier2, ...c.otherRelease].some((a) => a.unusuallyHigh);
  const card = (a: Alternative, i: number) => <ProductCard key={a.product.id} a={a} all={group.products} comparison={c} shard={shard} onReport={setReporting} refProduct={ref} index={i} />;

  return (
    <section className="stack tiers" aria-label={t("tiers.ariaCompared")} data-testid="tiers">
      {c.caution.text && (
        <div className="callout warn caution-banner" role="alert" data-testid="caution-banner">
          <AlertTriangle size={22} aria-hidden="true" />
          <span>
            <strong>{t("caution.text")}</strong> {c.caution.nti ? t("caution.nti") : t("caution.release")}
          </span>
        </div>
      )}

      {c.review && <ReviewNote notification={c.review} />}
      {c.court && <CourtNote court={c.court} />}
      {c.noStrength && (
        <div className="callout warn" role="note" data-testid="no-strength">
          <AlertTriangle size={22} aria-hidden="true" />
          <span>{t("tiers.noStrength")}</span>
        </div>
      )}

      <ScheduleNote salts={saltsFromDescriptor(group.descriptor)} form={group.form} />

      <p className="small muted">
        {!c.noStrength && t("tiers.same")} <FormBadge form={group.form} release={group.release} />{" "}
        <span data-testid="descriptor">{ingredientsFromDescriptor(group.descriptor).join(" + ")}</span>
      </p>

      {!c.noStrength && <p className="small muted" data-testid="saving-method" style={{ margin: 0 }}>{t("saving.method", { unit: unitName(t.lang, group.products[0]?.unitType ?? "tablet") })}{perDay ? ` ${t("common.monthNote")}` : ""}</p>}
      {anyUnusual && <p className="small muted" data-testid="unusual-rule" style={{ margin: 0 }}>{t("price.unusualRule")}</p>}
      {anyHigh && <p className="small muted" data-testid="unusual-high-rule" style={{ margin: 0 }}>{t("price.unusualHighRule")}</p>}
      {anyAlternatives && <AdviceNote />}

      <ListenButton build={(lang) => comparisonSpeech(lang, c, perDay)} />

      {!anyAlternatives && !unsettled && !c.noStrength && (
        <section className="card no-alt stack" data-testid="no-alternatives">
          <h2 style={{ margin: 0 }}>{t("tiers.noAlt")}</h2>
          <p className="small muted" style={{ margin: 0 }}>{t("tiers.noAltWhere", { name: ref?.name ?? ingredientsFromDescriptor(group.descriptor).join(" + ") })}</p>
          <div className="row">
            <Link className="btn small" to="/stores?filter=all" data-testid="no-alt-stores">
              <MapPin size={14} aria-hidden="true" /> {t("store.findNearby")}
            </Link>
            {stores.some((st) => st.url) && <a className="btn secondary small" href="#tier1-stores">{t("tiers.noAltOnline")}</a>}
          </div>
        </section>
      )}

      {c.tier1 && (
        <section className="card tier1" data-testid="tier1">
          <h2 className="tier-title">{t(unsettled ? "photo.listed" : "tiers.t1")}</h2>
          <p className="small muted" style={{ margin: 0 }}>{c.tier1.product.name} · {c.tier1.product.manufacturer}</p>
          {!unsettled && <h3 className="small" style={{ marginTop: 12 }}><Store size={16} aria-hidden="true" /> {t("tiers.t1stores")}</h3>}
          <ul className="store-rows" data-testid="store-rows" id="tier1-stores">
            {stores.map((s) => (
              <li key={s.store} data-store={s.store}>
                <span className="store-name">{s.store === "local" ? t("tiers.local") : s.name}</span>
                <span className="store-price">
                  {s.price.kind === "mrp" && <>{rupees(s.price.value)} <span className="muted small">· {s.price.asOf}</span></>}
                  {s.price.kind === "cached" && <>{rupees(s.price.value)} <span className="muted small">{t("tiers.seenAgo", { days: s.price.ageDays })}</span></>}
                  {s.price.kind === "community" && (
                    <>
                      {t("tiers.perUnit", { price: rupeesPerUnit(s.price.unitPrice), unit: t.lang === "en" ? unitWord(c.tier1!.product) : unitName(t.lang, unitWord(c.tier1!.product)) })}{" "}
                      <span className="muted small">{t("tiers.yourReports", { count: s.price.count })}</span>
                    </>
                  )}
                  {s.price.kind === "unknown" && s.url && <span className="muted small">{t("tiers.noPrice")}</span>}
                </span>
                {s.url ? (
                  <a className="btn secondary small" href={s.url} target="_blank" rel="noopener noreferrer" data-testid="store-link">
                    {t("tiers.checkStore", { store: s.name })} <ExternalLink size={14} aria-hidden="true" />
                    <span className="sr-only"> {t("tiers.newTab")}</span>
                  </a>
                ) : (
                  <span />
                )}
              </li>
            ))}
          </ul>
          <Community productId={c.tier1.product.id} />
          <div className="row" style={{ marginTop: 10 }}>
            <ReportButton p={c.tier1.product} all={group.products} onReport={setReporting} />
            {!unsettled && (
              <Link className="btn secondary small" to="/stores?filter=all" data-testid="find-pharmacy">
                <MapPin size={14} aria-hidden="true" /> {t("store.findNearby")}
              </Link>
            )}
          </div>
        </section>
      )}

      {/* under review, or with no strength stated, nothing is compared, so "no other brand" would be untrue */}
      {!c.review && !c.noStrength && <section data-testid="tier2">
        <div className="row between">
          <h2 className="tier-title">{ref ? t("tiers.t2") : t("tiers.t2noRef")}{" "}
            <Link to="/#kinds" className="kind-tag" data-testid="kind-tag-2">{t("kinds.k2.title")}</Link></h2>
          <div className="segmented" role="group" aria-label={t("tiers.ariaWhichBrands")}>
            <button type="button" aria-pressed={!establishedOnly} onClick={() => setEstablishedOnly(false)} data-testid="filter-all">{t("tiers.all")}</button>
            <button type="button" aria-pressed={establishedOnly} onClick={() => setEstablishedOnly(true)} data-testid="filter-established">{t("tiers.established")}</button>
          </div>
        </div>
        {c.tier2.length === 0 ? (
          <p className="muted small">{establishedOnly ? t("tiers.none2est") : t("tiers.none2")}</p>
        ) : (
          <ul className="result-list stagger">{(showAll ? c.tier2 : c.tier2.slice(0, SHOWN)).map(card)}</ul>
        )}
        {establishedOnly && (
          <p className="small muted" data-testid="established-count">{t("tiers.establishedCount", { n: c.tier2.length, total: allBrands })}</p>
        )}
        {c.tier2.length > SHOWN && !showAll && (
          <p className="small muted" data-testid="showing-cheapest">
            {t("tiers.showing", { count: c.tier2.length })}{" "}
            <button className="linklike" type="button" onClick={() => setShowAll(true)} data-testid="show-all">{t("tiers.showAll", { count: c.tier2.length })}</button>
          </p>
        )}
        {c.tier2.length > 0 && !unsettled && (
          <Link className="btn secondary small" to="/stores?filter=all" data-testid="find-pharmacy-t2">
            <MapPin size={14} aria-hidden="true" /> {t("store.findNearby")}
          </Link>
        )}
      </section>}

      {!c.review && !c.noStrength && <section data-testid="tier3">
        <h2 className="tier-title">{t("tiers.t3")}{" "}
          <Link to="/#kinds" className="kind-tag" data-testid="kind-tag-3">{t("kinds.k3.title")}</Link></h2>
        {c.tier3.janAushadhi.length + c.tier3.chains.length === 0 ? (
          <p className="muted small">{t("tiers.none3")}</p>
        ) : (
          <ul className="result-list stagger">
            {[...c.tier3.janAushadhi, ...c.tier3.chains].sort((a, b) => (a.product.unitPrice ?? Infinity) - (b.product.unitPrice ?? Infinity)).map(card)}
          </ul>
        )}
        {c.tier3.janAushadhi.length > 0 && !unsettled && (
          <Link
            className="btn small"
            to={`/stores?filter=janaushadhi${c.tier3.janAushadhi[0].product.drugCode ? `&code=${c.tier3.janAushadhi[0].product.drugCode}` : ""}`}
            data-testid="find-kendra"
          >
            <MapPin size={14} aria-hidden="true" /> {t("store.findKendra")}
          </Link>
        )}
      </section>}

      {c.otherRelease.length > 0 && (
        <section className="card stack" data-testid="other-release">
          <h2 style={{ margin: 0 }}>{t("tiers.otherRelease")}</h2>
          <p className="callout warn small" role="note" style={{ margin: 0 }}>
            <AlertTriangle size={18} aria-hidden="true" />
            <span>
              {c.releaseLabel ? t("tiers.otherReleaseNote", { label: c.releaseLabel }) : t("tiers.otherReleaseNoteNoLabel")}
            </span>
          </p>
          <ul className="result-list">
            {c.otherRelease.map((a, i) => (
              <ProductCard key={a.product.id} a={a} all={group.products} comparison={c} shard={shard} onReport={setReporting} refProduct={null} index={i} />
            ))}
          </ul>
        </section>
      )}

      {anyAlternatives && <PharmacistCardButton group={group} comparison={c} prescribed={ref} />}

      {reporting && <ReportPrice product={reporting} onClose={() => setReporting(null)} />}
    </section>
  );
}
