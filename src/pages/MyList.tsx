import { Copy, IdCard, Printer, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CardPanel } from "../components/PharmacistCard";
import { FormBadge } from "../components/FormBadge";
import { LoadFailed } from "../components/LoadFailed";
import { HeldNote } from "../components/HeldNote";
import { canonicalDescriptor, shardOf } from "../lib/canonical";
import { compareGroup, type Alternative } from "../lib/compare";
import { AdviceNote } from "../components/AdviceNote";
import { asOfText, data, pmbiAsOf } from "../lib/data";
import { AmountCheck } from "../components/AmountCheck";
import { NumberField } from "../components/NumberField";
import { mustConfirm, noSavingAt, packKind, typedNumber } from "../lib/amount";
import { claimMonths, householdLine, householdSummary, perDayOf, unitsPerMonth, type Choice, type HouseholdInput, type HouseholdLine, type PricePoint } from "../lib/household";
import { rupees, rupeesPerUnit } from "../lib/money";
import { removeFromList, updateItem, type ListItem } from "../lib/myList";
import { buildListCards, cardLines } from "../lib/pharmacistCard";
import { copyText } from "../lib/prompts";
import { priceMonth } from "../lib/priceStatus";
import { shards } from "../lib/shards";
import { monthLabel } from "../lib/sources";
import type { Product, ProductGroup } from "../lib/shardTypes";
import { useAsync } from "../lib/useAsync";
import { useMyList } from "../lib/useMyList";
import { useTitle } from "../lib/useTitle";
import { unitName, unitNames, useT } from "../lib/i18n";
import { householdSpeech } from "../lib/speech";
import { ListenButton } from "../components/ListenButton";

type Resolved = {
  item: ListItem;
  name: string;
  descriptor: string | null;
  group: ProductGroup | null;
  current: Product | null;
  brand: Product | null;
  /** the cheapest of Jan Aushadhi and the generic chains */
  generic: Product | null;
  /** the cheapest Jan Aushadhi medicine, when a generic chain is cheaper still */
  janAushadhi: Product | null;
  careful: boolean;
  /** the saved product's own listed price carries a warning (unusually low, or listed twice at different prices) */
  flagged?: boolean;
  /** ...or unusually high: its cost is shown, but no saving against it, until the person types what they pay */
  high?: boolean;
  /** couldn't be loaded */
  failed?: boolean;
  /** kept out of the app until a question about it is settled (data/curated/held-pending-verification.json) */
  held?: boolean;
};

/** Finds each saved medicine, its group, and the cheapest brand and generic options with the same unit. */
async function resolve(items: ListItem[]): Promise<Resolved[]> {
  return Promise.all(
    items.map(async (item): Promise<Resolved> => {
      let current: Product | null = null;
      let group: ProductGroup | null = null;
      let name = item.id;
      let descriptor: string | null = null;
      let failed = false;
      const official = data.byId.get(item.id);
      try {
        if (official) {
          name = official.name;
          descriptor = canonicalDescriptor(official.parsed);
          group = official.canonicalKey ? await shards.group(official.canonicalKey) : null;
          current = group?.products.find((p) => p.id === item.id) ?? (official.perUnit !== null && official.packQty
            ? { id: official.id, source: "pmbi", name: official.name, manufacturer: "", unitSize: official.unitSize, unitCount: official.packQty, unitType: official.packUnit, mrp: official.mrp, unitPrice: official.perUnit, drugCode: official.drugCode }
            : null);
        } else if (item.shard) {
          const found = await shards.product(item.id, item.shard);
          if (found) {
            current = found.product;
            group = found.group;
            name = found.product.name;
            descriptor = found.group.descriptor;
          } else {
            const heldAs = await shards.heldName(item.id);
            if (heldAs) return { item, name: heldAs, descriptor: null, group: null, current: null, brand: null, generic: null, janAushadhi: null, careful: false, held: true };
          }
        }
      } catch {
        failed = true; // offline and not saved yet: shown without options, and the page says so
      }
      let brand: Product | null = null;
      let generic: Product | null = null;
      let janAushadhi: Product | null = null;
      let flagged = false;
      let high = false;
      if (group && current) {
        const c = compareGroup(group, current.id);
        // only options that are actually cheaper per unit than what is taken now
        // never one whose price carries a warning (possible data error), as on the product page's headline
        const cheapest = (list: Alternative[]) =>
          list.find((a) => a.comparable && !a.unusuallyCheap && !a.conflictRange && a.savingPerUnit !== null && a.savingPerUnit > 0)?.product ?? null;
        brand = cheapest(c.tier2);
        generic = cheapest([...c.tier3.janAushadhi, ...c.tier3.chains].sort((a, b) => (a.product.unitPrice ?? Infinity) - (b.product.unitPrice ?? Infinity)));
        if (generic && generic.source !== "pmbi") janAushadhi = cheapest(c.tier3.janAushadhi);
        // the saved product itself may be one whose listed price looks wrong: say so on its row
        flagged = Boolean(c.refWarning.unusuallyCheap || c.refWarning.conflictRange);
        high = Boolean(c.refWarning.unusuallyHigh);
      }
      const careful = Boolean(group && (group.nti || ["sustained", "delayed", "dispersible", "dissolving"].includes(group.release)));
      return { item, name, descriptor: descriptor ?? group?.descriptor ?? null, group, current, brand, generic, janAushadhi, careful, flagged, high, failed };
    }),
  );
}

const point = (p: Product | null, label: string): PricePoint | null => (p && p.unitPrice !== null ? { name: p.name, unitPrice: p.unitPrice, unitType: p.unitType, label, month: priceMonth(p, pmbiAsOf()) ?? undefined } : null);

/** A high amount that hasn't been confirmed yet: nothing is worked out from it */
const unconfirmed = (r: Resolved) => mustConfirm(perDayOf(r.item), r.current?.unitType ?? "unit", r.item.okPerDay);

function inputFor(r: Resolved): HouseholdInput {
  const own = r.item.yourPrice && r.item.yourQty && r.current ? { name: r.current.name, unitPrice: r.item.yourPrice / r.item.yourQty, unitType: r.current.unitType } : null;
  return {
    current: own ?? point(r.current, "listed"),
    brand: point(r.brand, "brand"),
    generic: point(r.generic, "generic"),
    janAushadhi: point(r.janAushadhi, "janaushadhi"),
    unitsPerMonth: unconfirmed(r) ? null : unitsPerMonth(r.item.perDay, r.item.perMonth),
    // a choice that no longer has an option (the chain became dearer, the price was withdrawn) counts as no choice
    choice: r.item.choice === "janaushadhi" && !r.janAushadhi ? (r.generic?.source === "pmbi" ? "generic" : "current") : (r.item.choice ?? "current"),
    careful: r.careful,
    noSaving: noSavingAt(perDayOf(r.item), r.current?.unitType ?? "unit") || Boolean(r.high && !own),
  };
}

export const lineFor = (r: Resolved): HouseholdLine => householdLine(inputFor(r));

function Row({ r }: { r: Resolved }) {
  const { item } = r;
  const line = lineFor(r);
  const t = useT();
  const unit = r.current?.unitType ?? "unit";
  const unitWord = unitName(t.lang, unit);
  const unitWords = unitNames(t.lang, unit);
  // "Custom amount" opens an empty box: an amount nobody typed is never worked out
  const [custom, setCustom] = useState(false);
  const freq = custom || item.perMonth !== undefined ? "custom" : item.perDay !== undefined ? String(item.perDay) : "";
  // what is in the boxes; only a number that can be right is saved, so a slip never erases what was there
  const [boxes, setBoxes] = useState({ perMonth: String(item.perMonth ?? ""), yourPrice: String(item.yourPrice ?? ""), yourQty: String(item.yourQty ?? "") });
  const type = (key: keyof typeof boxes, kind: "positive" | "whole" = "positive") => (text: string) => {
    setBoxes((b) => ({ ...b, [key]: text }));
    const n = typedNumber(text, kind);
    // the amount stays as it was while its box is empty; the price and pack size are optional, so empty clears them
    if (n !== undefined || (text.trim() === "" && key !== "perMonth")) updateItem(item.id, { [key]: n });
  };
  const kept = (key: keyof typeof boxes) => (item[key] !== undefined ? t("num.kept", { n: item[key]! }) : undefined);
  const link = r.current && r.current.source !== "pmbi" ? `/p/${item.shard ?? shardOf(r.group?.key ?? "")}/${item.id}` : `/m/${item.id}`;

  return (
    <li className="card" data-testid="list-item">
      <div className="row between">
        <h2 className="item-title"><Link to={link}>{r.name}</Link></h2>
        <button className="btn danger small" type="button" onClick={() => removeFromList(item.id)} aria-label={t("list.removeName", { name: r.name })}>
          <Trash2 size={16} aria-hidden="true" /> {t("list.remove")}
        </button>
      </div>
      {r.group && <p className="small" style={{ margin: "4px 0" }}><FormBadge form={r.group.form} release={r.group.release} /></p>}
      {r.held && <HeldNote names={[r.name]} />}
      {r.careful && <p className="small warn-text">{t("caution.short")}</p>}
      {r.flagged && <p className="small warn-text" data-testid="list-unusual">{t("list.unusualPrice")}</p>}
      {r.high && !(item.yourPrice && item.yourQty) && <p className="small warn-text" data-testid="list-unusual-high">{t("list.unusualHigh")}{!r.careful && ` ${t("list.typeYourPrice")}`}</p>}
      <div className="grid two">
        <label className="field">
          {t("list.howOften")}
          <select
            value={freq}
            onChange={(e) => {
              const v = e.target.value;
              setCustom(v === "custom");
              if (v === "custom") {
                setBoxes((b) => ({ ...b, perMonth: String(item.perMonth ?? "") }));
                updateItem(item.id, { perDay: undefined });
              }
              else updateItem(item.id, { perDay: v === "" ? undefined : Number(v), perMonth: undefined });
            }}
            data-testid="frequency"
          >
            <option value="">{t("list.choose")}</option>
            <option value="1">{t("list.perDay", { n: 1, unit: unitWord })}</option>
            <option value="2">{t("list.perDay", { n: 2, unit: unitWords })}</option>
            <option value="3">{t("list.perDay", { n: 3, unit: unitWords })}</option>
            <option value="custom">{t("list.custom")}</option>
          </select>
        </label>
        {freq === "custom" && (
          <NumberField label={t("list.unitsMonth", { unit: unitWords })} min="1" step="any" inputMode="decimal" value={boxes.perMonth} onChange={type("perMonth")} errorNote={kept("perMonth")} data-testid="per-month" />
        )}
        <label className="field">
          {t("list.option")}
          <select value={inputFor(r).choice} onChange={(e) => updateItem(item.id, { choice: e.target.value as Choice })} data-testid="choice">
            <option value="current">{t("list.keepCurrent")}{r.current?.unitPrice ? ` (${rupeesPerUnit(r.current.unitPrice)}/${unitWord})` : ""}</option>
            <option value="brand" disabled={!r.brand}>{r.brand ? `${t("list.cheaperBrand")}: ${r.brand.name} (${rupeesPerUnit(r.brand.unitPrice ?? 0)}/${unitWord})` : t("list.cheaperBrandNone")}</option>
            <option value="generic" disabled={!r.generic}>
              {r.generic
                ? `${r.generic.source === "pmbi" ? t("list.janAushadhi") : r.generic.chain ?? t("list.genericChain")}: ${r.generic.name} (${rupeesPerUnit(r.generic.unitPrice ?? 0)}/${unitWord})`
                : t("list.genericNone")}
            </option>
            {r.generic && r.generic.source !== "pmbi" && (
              <option value="janaushadhi" disabled={!r.janAushadhi}>
                {r.janAushadhi ? `${t("list.janAushadhi")}: ${r.janAushadhi.name} (${rupeesPerUnit(r.janAushadhi.unitPrice ?? 0)}/${unitWord})` : t("list.janAushadhiNone")}
              </option>
            )}
          </select>
        </label>
        <NumberField label={<>{t("list.yourPrice")} <small>{t("list.optional")}</small></>} min="0" step="0.01" inputMode="decimal" value={boxes.yourPrice} onChange={type("yourPrice")} errorNote={kept("yourPrice")} data-testid="your-price" />
        <NumberField label={t("list.unitsInPack", { unit: unitWords })} kind={packKind(unit)} min="1" step={packKind(unit) === "whole" ? "1" : "any"} inputMode="decimal" value={boxes.yourQty} onChange={type("yourQty", packKind(unit))} errorNote={kept("yourQty")} data-testid="your-qty" />
      </div>
      <div style={{ marginTop: 10 }}>
        <AmountCheck perDay={perDayOf(item)} unit={unit} confirmed={item.okPerDay} onConfirm={(okPerDay) => updateItem(item.id, { okPerDay })} />
      </div>
      <p className="small" style={{ margin: "10px 0 0" }} data-testid="item-monthly">
        {line.currentMonthly === null
          ? unconfirmed(r) ? t("amount.hidden") : t(freq === "custom" ? "list.typeMonthly" : "list.chooseHowOften")
          : line.unitMismatch
            ? t("list.unitMismatch")
            : line.monthlySaving !== null && line.monthlySaving > 0
              ? t("list.nowWith", { now: rupees(line.currentMonthly), with: rupees(line.chosenMonthly ?? 0), less: rupees(line.monthlySaving) })
              : t("list.about", { amount: rupees(line.currentMonthly) })}
      </p>
    </li>
  );
}

/** What the pharmacist's card says for a medicine */
function askFor(r: Resolved): string {
  const choice = inputFor(r).choice;
  const p = choice === "brand" ? r.brand : choice === "generic" ? r.generic : choice === "janaushadhi" ? r.janAushadhi : null;
  return p ? `Ask for: ${p.name}${p.drugCode ? ` (Jan Aushadhi code ${p.drugCode})` : ""}` : "Keep current brand";
}

export default function MyList() {
  const t = useT();
  useTitle(t("household.title"));
  const list = useMyList();
  const [copied, setCopied] = useState(false);
  const [showCard, setShowCard] = useState(false);
  const ids = list.map((i) => `${i.id}:${i.shard ?? ""}`).join(",");
  const state = useAsync(() => resolve(list), [ids], true);
  // the list's numbers change without refetching: merge fresh settings into what was resolved
  const resolved = useMemo(() => (state.data ?? []).map((r) => ({ ...r, item: list.find((i) => i.id === r.item.id) ?? r.item })).filter((r) => list.some((i) => i.id === r.item.id)), [state.data, list]);
  const summary = householdSummary(resolved.map(lineFor));
  const months = claimMonths(resolved.map(inputFor)).map((m) => monthLabel(m, t.lang));
  const toConfirm = resolved.filter(unconfirmed).length;
  const cards = useMemo(
    () => buildListCards(resolved.filter((r) => r.descriptor).map((r) => ({
      name: r.name,
      descriptor: r.descriptor!,
      careful: r.careful,
      choice: askFor(r),
    })), resolved.filter((r) => !r.descriptor).map((r) => r.name)),
    [resolved],
  );

  const copyAll = async () => {
    const lines = resolved.map((r) => `• ${r.name}${r.descriptor ? `: ${r.descriptor.split(" | ")[0].replace(/=/g, " ").replace(/; /g, " + ")}` : ""}`);
    const text = `Medicines I'd like to ask about:\n${lines.join("\n")}\n\n(Information only: please confirm with the pharmacist or doctor.)`;
    setCopied(await copyText(text));
    window.setTimeout(() => setCopied(false), 3000);
  };

  if (list.length === 0) {
    return (
      <div className="stack" data-testid="list-empty">
        <h1>{t("household.title")}</h1>
        <p className="muted">{t("list.emptyText")}</p>
        <div className="row">
          <Link className="btn" to="/">{t("list.searchMedicines")}</Link>
          <Link className="btn secondary" to="/check">{t("nav.check")}</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="stack">
      <h1>{t("household.title")}</h1>
      <p className="muted small">{t("list.savedOnly", { date: asOfText(t.lang) })}</p>

      {resolved.some((r) => r.failed) && <LoadFailed text={t("load.someMissing", { n: resolved.filter((r) => r.failed).length })} onRetry={state.retry} testId="list-failed" />}

      <section className="stat household" data-testid="list-totals" aria-live="polite">
        {summary.counted === 0 ? (
          <p style={{ margin: 0 }}>{toConfirm > 0 ? t("household.toConfirm", { count: toConfirm }) : t("household.empty")}</p>
        ) : (
          <>
            <div className="big" data-testid="household-saving">
              {summary.monthlySaving > 0 ? t("household.save", { amount: rupees(summary.monthlySaving) }) : t("household.perMonth", { amount: rupees(summary.currentMonthly) })}
            </div>
            {summary.monthlySaving > 0 && <AdviceNote />}
            <p className="small" style={{ margin: "6px 0 0" }}>
              {summary.monthlySaving > 0 && <>{t("household.year", { amount: rupees(summary.yearlySaving) })} </>}
              {t("household.now", { amount: rupees(summary.currentMonthly), count: summary.counted })}{" "}
              {summary.monthlySaving > 0 && <>{t("household.choices", { amount: rupees(summary.chosenMonthly) })} </>}
              {summary.potentialMonthlySaving > summary.monthlySaving && (
                <>{t("household.potential", { amount: rupees(summary.potentialMonthlySaving), year: rupees(summary.potentialYearlySaving) })} </>
              )}
              {summary.skipped > toConfirm && <>{t("household.skipped", { count: summary.skipped - toConfirm })} </>}
              {toConfirm > 0 && <strong data-testid="household-to-confirm">{t("household.toConfirm", { count: toConfirm })}</strong>}
            </p>
            <p className="small muted" style={{ margin: "6px 0 0" }} data-testid="month-note">{t("common.monthNote")}</p>
            {months.length > 0 && <p className="small muted" style={{ margin: "6px 0 0" }} data-testid="household-dates">{t("household.dates", { months: months.join(", ") })}</p>}
          </>
        )}
        <div style={{ marginTop: 10 }}>
          <ListenButton build={(lang) => householdSpeech(lang, summary, months)} testId="listen-household" />
        </div>
      </section>

      {state.loading && resolved.length === 0 ? <p className="muted" role="status">{t("list.loading")}</p> : (
        <ul className="result-list">
          {resolved.map((r) => <Row key={r.item.id} r={r} />)}
        </ul>
      )}

      <div className="row no-print">
        <button className="btn" type="button" onClick={() => setShowCard(true)} data-testid="list-card-open">
          <IdCard size={18} aria-hidden="true" /> {t("list.cardButton")}
        </button>
        <Link className="btn secondary" to="/list/print"><Printer size={18} aria-hidden="true" /> {t("list.showPharmacist")}</Link>
        <button className="btn secondary" type="button" onClick={() => void copyAll()}>
          <Copy size={18} aria-hidden="true" /> {copied ? t("list.copied") : t("list.copy")}
        </button>
      </div>
      {showCard && cards.map((card, i) => (
        <CardPanel key={i} card={card} fileName={`stripwise-my-medicines${cards.length > 1 ? `-${i + 1}` : ""}.png`} shareText={cardLines(card).slice(0, card.list?.length).map((l) => `• ${l.label}: ${l.value}`).join("\n")} />
      ))}
      <p className="small muted">{t("list.footer")}</p>
    </div>
  );
}
