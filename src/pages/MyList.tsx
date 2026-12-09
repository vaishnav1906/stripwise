import { Copy, Printer, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { asOfText, data } from "../lib/data";
import { rupees, round2 } from "../lib/money";
import { removeFromList, updateItem, type ListItem } from "../lib/myList";
import { describeComposition } from "../lib/normalise";
import { copyText } from "../lib/prompts";
import { useMyList } from "../lib/useMyList";
import { useTitle } from "../lib/useTitle";

const num = (s: string): number | undefined => (s.trim() === "" || !Number.isFinite(Number(s)) || Number(s) < 0 ? undefined : Number(s));

export function monthly(item: ListItem, officialPerUnit: number | null) {
  const perDay = item.perDay;
  const yourPerUnit = item.yourPrice && item.yourQty ? item.yourPrice / item.yourQty : undefined;
  if (!perDay || !officialPerUnit) return { now: undefined, official: undefined, save: undefined };
  const official = round2(officialPerUnit * perDay * 30);
  const now = yourPerUnit !== undefined ? round2(yourPerUnit * perDay * 30) : undefined;
  const save = now !== undefined && now > official ? round2(now - official) : 0;
  return { now, official, save };
}

export default function MyList() {
  useTitle("My medicines");
  const list = useMyList();
  const [copied, setCopied] = useState(false);
  const rows = list.map((item) => ({ item, m: data.byId.get(item.id) })).filter((r) => r.m);

  const totals = rows.reduce(
    (t, { item, m }) => {
      const x = monthly(item, m!.perUnit);
      if (x.now !== undefined && x.official !== undefined) {
        t.now += x.now;
        t.official += x.official;
        t.save += x.save ?? 0;
        t.counted += 1;
      }
      return t;
    },
    { now: 0, official: 0, save: 0, counted: 0 },
  );

  const copyAll = async () => {
    const lines = rows.map(({ m }) => `• ${describeComposition(m!.parsed)} ${m!.parsed.form} (generic name: ${m!.name})`);
    const text = `Generic medicines I'd like to ask about:\n${lines.join("\n")}\n\n(Information only: please confirm with the pharmacist or doctor.)`;
    setCopied(await copyText(text));
    window.setTimeout(() => setCopied(false), 3000);
  };

  if (rows.length === 0) {
    return (
      <div className="stack" data-testid="list-empty">
        <h1>My medicines</h1>
        <p className="muted">Nothing here yet. Add the medicines you take, and see what they cost each month next to the official generics. Your list stays on this device.</p>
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
      <p className="muted small">Saved only on this device. Nothing is sent anywhere. Prices as of {asOfText()}.</p>

      <ul className="result-list">
        {rows.map(({ item, m }) => {
          const x = monthly(item, m!.perUnit);
          return (
            <li key={item.id} className="card" data-testid="list-item">
              <div className="row between">
                <h3 style={{ margin: 0 }}><Link to={`/m/${m!.id}`}>{m!.name}</Link></h3>
                <button className="btn danger small" type="button" onClick={() => removeFromList(item.id)} aria-label={`Remove ${m!.name}`}>
                  <Trash2 size={16} aria-hidden="true" /> Remove
                </button>
              </div>
              <p className="small muted">{m!.mrp > 0 ? `${rupees(m!.mrp)} for ${m!.unitSize}` : "Official price still being processed"}</p>
              <div className="grid two">
                <label className="field">
                  {m!.packUnit}s per day
                  <input type="number" min="0" step="0.5" inputMode="decimal" defaultValue={item.perDay ?? ""} onChange={(e) => updateItem(item.id, { perDay: num(e.target.value) })} />
                </label>
                <label className="field">
                  Price you pay for the pack (₹)
                  <input type="number" min="0" step="0.01" inputMode="decimal" defaultValue={item.yourPrice ?? ""} onChange={(e) => updateItem(item.id, { yourPrice: num(e.target.value) })} />
                </label>
                <label className="field">
                  {m!.packUnit}s in that pack
                  <input type="number" min="1" step="1" inputMode="numeric" defaultValue={item.yourQty ?? ""} onChange={(e) => updateItem(item.id, { yourQty: num(e.target.value) })} />
                </label>
              </div>
              <p className="small" style={{ margin: "10px 0 0" }} data-testid="item-monthly">
                {x.official === undefined
                  ? "Add the amount per day (and your price) to see monthly costs."
                  : x.now === undefined
                    ? `Official generic: about ${rupees(x.official)} a month.`
                    : x.save && x.save > 0
                      ? `You: about ${rupees(x.now)} a month. Official generic: about ${rupees(x.official)}. Difference: ${rupees(x.save)} a month.`
                      : `You: about ${rupees(x.now)} a month, the same as or less than the official generic (${rupees(x.official)}).`}
              </p>
            </li>
          );
        })}
      </ul>

      {totals.counted > 0 && (
        <section className="stat" data-testid="list-totals" aria-live="polite">
          <div className="big">{totals.save > 0 ? `Up to ${rupees(totals.save)} a month` : "No difference found"}</div>
          <p className="small" style={{ margin: "6px 0 0" }}>
            Across the {totals.counted} medicine{totals.counted > 1 ? "s" : ""} with a price and daily amount: about {rupees(totals.now)} now, about {rupees(totals.official)} at the official generic prices.
          </p>
        </section>
      )}

      <div className="row no-print">
        <Link className="btn" to="/list/print"><Printer size={18} aria-hidden="true" /> Show my pharmacist</Link>
        <button className="btn secondary" type="button" onClick={() => void copyAll()}>
          <Copy size={18} aria-hidden="true" /> {copied ? "Copied" : "Copy as text"}
        </button>
      </div>
      <p className="small muted">Savings are estimates. Ask your doctor or pharmacist before switching any medicine.</p>
    </div>
  );
}
