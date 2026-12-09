import { Copy, IdCard, Printer, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CardPanel } from "../components/PharmacistCard";
import { FormBadge } from "../components/FormBadge";
import { canonicalDescriptor, shardOf } from "../lib/canonical";
import { compareGroup } from "../lib/compare";
import { asOfText, data } from "../lib/data";
import { householdLine, householdSummary, unitsPerMonth, type Choice, type HouseholdLine, type PricePoint } from "../lib/household";
import { rupees, rupeesShort } from "../lib/money";
import { removeFromList, updateItem, type ListItem } from "../lib/myList";
import { buildListCard } from "../lib/pharmacistCard";
import { copyText } from "../lib/prompts";
import { shards } from "../lib/shards";
import type { Product, ProductGroup } from "../lib/shardTypes";
import { useAsync } from "../lib/useAsync";
import { useMyList } from "../lib/useMyList";
import { useTitle } from "../lib/useTitle";
import { useT } from "../lib/i18n";
import { householdSpeech } from "../lib/speech";
import { ListenButton } from "../components/ListenButton";

type Resolved = {
  item: ListItem;
  name: string;
  descriptor: string | null;
  group: ProductGroup | null;
  current: Product | null;
  brand: Product | null;
  generic: Product | null;
  careful: boolean;
};

const num = (s: string): number | undefined => (s.trim() === "" || !Number.isFinite(Number(s)) || Number(s) < 0 ? undefined : Number(s));

/** Finds each saved medicine, its group, and the cheapest brand and generic options with the same unit. */
async function resolve(items: ListItem[]): Promise<Resolved[]> {
  return Promise.all(
    items.map(async (item): Promise<Resolved> => {
      let current: Product | null = null;
      let group: ProductGroup | null = null;
      let name = item.id;
      let descriptor: string | null = null;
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
          }
        }
      } catch {
        // offline and not saved yet: shown without options
      }
      let brand: Product | null = null;
      let generic: Product | null = null;
      if (group && current) {
        const c = compareGroup(group, current.id);
        // only options that are actually cheaper per unit than what is taken now
        const cheapest = (list: { product: Product; comparable: boolean; savingPerUnit: number | null }[]) =>
          list.find((a) => a.comparable && a.savingPerUnit !== null && a.savingPerUnit > 0)?.product ?? null;
        brand = cheapest(c.tier2);
        generic = cheapest([...c.tier3.janAushadhi, ...c.tier3.chains].sort((a, b) => (a.product.unitPrice ?? Infinity) - (b.product.unitPrice ?? Infinity)));
      }
      const careful = Boolean(group && (group.nti || ["sustained", "delayed", "dispersible", "dissolving"].includes(group.release)));
      return { item, name, descriptor: descriptor ?? group?.descriptor ?? null, group, current, brand, generic, careful };
    }),
  );
}

const point = (p: Product | null, label: string): PricePoint | null => (p && p.unitPrice !== null ? { name: p.name, unitPrice: p.unitPrice, unitType: p.unitType, label } : null);

export function lineFor(r: Resolved): HouseholdLine {
  const own = r.item.yourPrice && r.item.yourQty && r.current ? { name: r.current.name, unitPrice: r.item.yourPrice / r.item.yourQty, unitType: r.current.unitType } : null;
  return householdLine({
    current: own ?? point(r.current, "listed"),
    brand: point(r.brand, "brand"),
    generic: point(r.generic, "generic"),
    unitsPerMonth: unitsPerMonth(r.item.perDay, r.item.perMonth),
    choice: r.item.choice ?? "current",
    careful: r.careful,
  });
}

function Row({ r }: { r: Resolved }) {
  const { item } = r;
  const line = lineFor(r);
  const unit = r.current?.unitType ?? "unit";
  const freq = item.perMonth !== undefined ? "custom" : item.perDay !== undefined ? String(item.perDay) : "";
  const link = r.current && r.current.source !== "pmbi" ? `/p/${item.shard ?? shardOf(r.group?.key ?? "")}/${item.id}` : `/m/${item.id}`;

  return (
    <li className="card" data-testid="list-item">
      <div className="row between">
        <h3 style={{ margin: 0 }}><Link to={link}>{r.name}</Link></h3>
        <button className="btn danger small" type="button" onClick={() => removeFromList(item.id)} aria-label={`Remove ${r.name}`}>
          <Trash2 size={16} aria-hidden="true" /> Remove
        </button>
      </div>
      {r.group && <p className="small" style={{ margin: "4px 0" }}><FormBadge form={r.group.form} release={r.group.release} /></p>}
      {r.careful && <p className="small warn-text">Ask your doctor before switching brands for this medicine.</p>}
      <div className="grid two">
        <label className="field">
          How often
          <select
            value={freq}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "custom") updateItem(item.id, { perDay: undefined, perMonth: item.perMonth ?? 30 });
              else updateItem(item.id, { perDay: v === "" ? undefined : Number(v), perMonth: undefined });
            }}
            data-testid="frequency"
          >
            <option value="">Choose…</option>
            <option value="1">1 {unit} a day</option>
            <option value="2">2 a day</option>
            <option value="3">3 a day</option>
            <option value="custom">Custom amount a month</option>
          </select>
        </label>
        {freq === "custom" && (
          <label className="field">
            {unit === "ml" || unit === "g" ? unit : `${unit}s`} a month
            <input type="number" min="1" step="1" inputMode="numeric" defaultValue={item.perMonth ?? ""} onChange={(e) => updateItem(item.id, { perMonth: num(e.target.value) })} data-testid="per-month" />
          </label>
        )}
        <label className="field">
          Option
          <select value={item.choice ?? "current"} onChange={(e) => updateItem(item.id, { choice: e.target.value as Choice })} data-testid="choice">
            <option value="current">Keep current{r.current?.unitPrice ? ` (${rupeesShort(r.current.unitPrice)}/${unit})` : ""}</option>
            <option value="brand" disabled={!r.brand}>{r.brand ? `Cheaper brand: ${r.brand.name} (${rupeesShort(r.brand.unitPrice ?? 0)}/${unit})` : "Cheaper brand (none cheaper found)"}</option>
            <option value="generic" disabled={!r.generic}>
              {r.generic
                ? `${r.generic.source === "pmbi" ? "Jan Aushadhi" : r.generic.chain ?? "Generic chain"}: ${r.generic.name} (${rupeesShort(r.generic.unitPrice ?? 0)}/${unit})`
                : "Jan Aushadhi / generic chain (none cheaper found)"}
            </option>
          </select>
        </label>
        <label className="field">
          Your price for a pack (₹) <small>(optional)</small>
          <input type="number" min="0" step="0.01" inputMode="decimal" defaultValue={item.yourPrice ?? ""} onChange={(e) => updateItem(item.id, { yourPrice: num(e.target.value) })} />
        </label>
        <label className="field">
          {unit === "ml" || unit === "g" ? unit : `${unit}s`} in that pack
          <input type="number" min="1" step="1" inputMode="numeric" defaultValue={item.yourQty ?? ""} onChange={(e) => updateItem(item.id, { yourQty: num(e.target.value) })} />
        </label>
      </div>
      <p className="small" style={{ margin: "10px 0 0" }} data-testid="item-monthly">
        {line.currentMonthly === null
          ? "Choose how often it's taken to see the monthly cost."
          : line.unitMismatch
            ? "The option chosen is priced in a different unit, so it isn't compared."
            : line.monthlySaving !== null && line.monthlySaving > 0
              ? `Now about ${rupees(line.currentMonthly)} a month; with this option about ${rupees(line.chosenMonthly ?? 0)}: ${rupees(line.monthlySaving)} less.`
              : `About ${rupees(line.currentMonthly)} a month.`}
      </p>
    </li>
  );
}

export default function MyList() {
  const t = useT();
  useTitle(t("household.title"));
  const list = useMyList();
  const [copied, setCopied] = useState(false);
  const [showCard, setShowCard] = useState(false);
  const ids = list.map((i) => `${i.id}:${i.shard ?? ""}`).join(",");
  const state = useAsync(() => resolve(list), [ids]);
  // the list's numbers change without refetching: merge fresh settings into what was resolved
  const resolved = useMemo(() => (state.data ?? []).map((r) => ({ ...r, item: list.find((i) => i.id === r.item.id) ?? r.item })).filter((r) => list.some((i) => i.id === r.item.id)), [state.data, list]);
  const summary = householdSummary(resolved.map(lineFor));
  const card = useMemo(
    () => buildListCard(resolved.filter((r) => r.descriptor).map((r) => ({
      name: r.name,
      descriptor: r.descriptor!,
      careful: r.careful,
      choice: r.item.choice === "brand" && r.brand ? `Ask for: ${r.brand.name}` : r.item.choice === "generic" && r.generic ? `Ask for: ${r.generic.name}${r.generic.drugCode ? ` (Jan Aushadhi code ${r.generic.drugCode})` : ""}` : "Keep current brand",
    }))),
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
        <h1>My medicines</h1>
        <p className="muted">Nothing here yet. Add the medicines your household takes, and see what they cost each month next to exact equivalents. Your list stays on this device.</p>
        <div className="row">
          <Link className="btn" to="/">Search medicines</Link>
          <Link className="btn secondary" to="/check">Check my strip</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="stack">
      <h1>My medicines</h1>
      <p className="muted small">Saved only on this device. Prices: Jan Aushadhi list as of {asOfText()}; brand prices are listed MRPs (Nov 2022).</p>

      <section className="stat household" data-testid="list-totals" aria-live="polite">
        {summary.counted === 0 ? (
          <p style={{ margin: 0 }}>{t("household.empty")}</p>
        ) : (
          <>
            <div className="big" data-testid="household-saving">
              {summary.monthlySaving > 0 ? t("household.save", { amount: rupees(summary.monthlySaving) }) : t("household.perMonth", { amount: rupees(summary.currentMonthly) })}
            </div>
            <p className="small" style={{ margin: "6px 0 0" }}>
              {summary.monthlySaving > 0 && <>{t("household.year", { amount: rupees(summary.yearlySaving) })} </>}
              {t("household.now", { amount: rupees(summary.currentMonthly), count: summary.counted })}{" "}
              {summary.monthlySaving > 0 && <>{t("household.choices", { amount: rupees(summary.chosenMonthly) })} </>}
              {summary.potentialMonthlySaving > summary.monthlySaving && (
                <>{t("household.potential", { amount: rupees(summary.potentialMonthlySaving), year: rupees(summary.potentialYearlySaving) })} </>
              )}
              {summary.skipped > 0 && <>{t("household.skipped", { count: summary.skipped })}</>}
            </p>
          </>
        )}
        <div style={{ marginTop: 10 }}>
          <ListenButton build={(lang) => householdSpeech(lang, summary)} testId="listen-household" />
        </div>
      </section>

      {state.loading && resolved.length === 0 ? <p className="muted" role="status">Loading your medicines…</p> : (
        <ul className="result-list">
          {resolved.map((r) => <Row key={r.item.id} r={r} />)}
        </ul>
      )}

      <div className="row no-print">
        <button className="btn" type="button" onClick={() => setShowCard(true)} data-testid="list-card-open">
          <IdCard size={18} aria-hidden="true" /> Card for the pharmacist
        </button>
        <Link className="btn secondary" to="/list/print"><Printer size={18} aria-hidden="true" /> Show my pharmacist</Link>
        <button className="btn secondary" type="button" onClick={() => void copyAll()}>
          <Copy size={18} aria-hidden="true" /> {copied ? "Copied" : "Copy as text"}
        </button>
      </div>
      {showCard && <CardPanel card={card} fileName="stripwise-my-medicines.png" shareText={card.list?.map((i) => `• ${i.name}: ${i.composition}. ${i.choice}`).join("\n") ?? ""} />}
      <p className="small muted">Savings are estimates from listed prices. Ask your doctor or pharmacist before switching any medicine.</p>
    </div>
  );
}
