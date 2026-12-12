import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AskAI } from "../components/AskAI";
import { Flags } from "../components/Flags";
import { priceText } from "../components/MedicineCard";
import { ProbableList, SimilarList } from "../components/MatchLists";
import { SavingsSummary } from "../components/SavingsSummary";
import { asOfText, data } from "../lib/data";
import { findMatches } from "../lib/match";
import { perUnitText, savings } from "../lib/money";
import { addToList, updateItem } from "../lib/myList";
import { describeComposition, parseMedicine } from "../lib/normalise";
import { buildPrompt } from "../lib/prompts";
import type { Form, Medicine } from "../lib/types";
import { useT } from "../lib/i18n";
import { useTitle } from "../lib/useTitle";
import { TierView } from "../components/TierView";
import { BannedWarning, useBanned } from "../components/BannedWarning";
import { canonicalKey } from "../lib/canonical";
import { shards } from "../lib/shards";
import { useAsync } from "../lib/useAsync";

const FORMS: { value: Form; label: string; qty: string }[] = [
  { value: "tablet", label: "Tablet", qty: "Tablets in the strip" },
  { value: "capsule", label: "Capsule", qty: "Capsules in the strip" },
  { value: "syrup", label: "Syrup", qty: "ml in the bottle" },
  { value: "suspension", label: "Suspension", qty: "ml in the bottle" },
  { value: "solution", label: "Solution", qty: "ml in the bottle" },
  { value: "drops", label: "Drops", qty: "ml in the bottle" },
  { value: "injection", label: "Injection", qty: "Vials in the pack" },
  { value: "ointment", label: "Ointment", qty: "Grams in the tube" },
  { value: "cream", label: "Cream", qty: "Grams in the tube" },
  { value: "gel", label: "Gel", qty: "Grams in the tube" },
  { value: "powder", label: "Powder or sachet", qty: "Sachets in the pack" },
];

const toNum = (s: string | null) => (s === null || s.trim() === "" || !Number.isFinite(Number(s)) ? NaN : Number(s));

function Result({ m, price, qty, perDay }: { m: Medicine; price: number; qty: number; perDay: number }) {
  const s = m.perUnit !== null ? savings({ yourPrice: price, yourQty: qty, officialPerUnit: m.perUnit, perDay }) : null;
  const [added, setAdded] = useState(false);
  return (
    <article className="card" data-testid="check-match">
      <h3><Link to={`/m/${m.id}`}>{m.name}</Link></h3>
      <p className="small" style={{ marginBottom: 8 }}>
        <span className="price">{priceText(m)}</span>
        {m.perUnit !== null && <span className="muted"> · {perUnitText(m.perUnit, m.packUnit)}</span>}
        <span className="muted"> · Jan Aushadhi code {m.drugCode}</span>
      </p>
      <Flags flags={m.flags} />
      {s && m.perUnit !== null && (
        <div style={{ marginTop: 10 }}>
          <SavingsSummary s={s} unit={m.packUnit} officialPerUnit={m.perUnit} />
        </div>
      )}
      <div className="row" style={{ marginTop: 12 }}>
        <button
          className="btn secondary small"
          type="button"
          disabled={added}
          onClick={() => {
            addToList(m.id);
            updateItem(m.id, {
              perDay: Number.isFinite(perDay) ? perDay : undefined,
              yourPrice: Number.isFinite(price) ? price : undefined,
              yourQty: Number.isFinite(qty) ? qty : undefined,
            });
            setAdded(true);
          }}
        >
          {added ? "Added to My medicines" : "Add to My medicines"}
        </button>
        <Link className="btn secondary small" to={`/m/${m.id}`}>Details</Link>
      </div>
    </article>
  );
}

export default function Check() {
  const t = useT();
  useTitle("Check my strip");
  const [params, setParams] = useSearchParams();
  const c = (params.get("c") ?? "").trim();
  const f = (FORMS.find((x) => x.value === params.get("f"))?.value ?? "tablet") as Form;
  const price = toNum(params.get("p"));
  const qty = toNum(params.get("n"));
  const perDay = toNum(params.get("d"));

  const [form, setForm] = useState({
    c,
    f: f as string,
    n: params.get("n") ?? "",
    p: params.get("p") ?? "",
    d: params.get("d") ?? "",
  });
  const [error, setError] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (form.c.trim().length < 3) {
      setError("Type the composition printed on the strip, for example “Pantoprazole 40 mg”.");
      return;
    }
    setError("");
    const next = new URLSearchParams();
    next.set("c", form.c.trim());
    next.set("f", form.f);
    for (const k of ["n", "p", "d"] as const) if (form[k].trim() !== "") next.set(k, form[k].trim());
    setParams(next);
  };

  const parsed = c ? parseMedicine(c, f) : null;
  const key = parsed ? canonicalKey(parsed) : null;
  const tiers = useAsync(() => (key ? shards.group(key) : Promise.resolve(null)), [key]);
  const matches = parsed ? findMatches(parsed, data.catalog) : null;
  // a combination prohibited in India: warn, and offer no "equivalents" for it
  const banned = useBanned(parsed);
  const noStrength = parsed ? parsed.components.some((x) => !x.strength) && !parsed.total : false;
  const qtyLabel = FORMS.find((x) => x.value === form.f)?.qty ?? "Pack size";
  const havePack = Number.isFinite(qty) ? `${qty} per pack` : undefined;

  return (
    <div className="stack">
      <h1>Check my strip</h1>
      <p><Link className="btn secondary" to="/photo">Use a photo instead of typing</Link></p>
      <p className="muted">Type what's printed on your strip or box. We look for the official generic with exactly the same composition.</p>

      <form className="card" onSubmit={submit} noValidate>
        <div className="grid two">
          <label className="field" htmlFor="c" style={{ gridColumn: "1 / -1" }}>
            Composition on the strip
            <small>The salt and strength, like “Paracetamol 500 mg”, or for a combination “Amoxycillin 500 mg + Clavulanic Acid 125 mg”.</small>
            <input id="c" type="text" value={form.c} onChange={(e) => setForm({ ...form, c: e.target.value })} placeholder="e.g. Pantoprazole 40 mg" autoComplete="off" aria-describedby={error ? "c-err" : undefined} aria-invalid={error ? true : undefined} />
          </label>
          <label className="field" htmlFor="f">
            What is it?
            <select id="f" value={form.f} onChange={(e) => setForm({ ...form, f: e.target.value })}>
              {FORMS.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
            </select>
          </label>
          <label className="field" htmlFor="n">
            {qtyLabel}
            <input id="n" type="number" inputMode="numeric" min="1" value={form.n} onChange={(e) => setForm({ ...form, n: e.target.value })} placeholder="e.g. 10" />
          </label>
          <label className="field" htmlFor="p">
            Price on the strip (₹)
            <input id="p" type="number" inputMode="decimal" min="0" step="0.01" value={form.p} onChange={(e) => setForm({ ...form, p: e.target.value })} placeholder="e.g. 30" />
          </label>
          <label className="field" htmlFor="d">
            Per day <small>(optional, for a monthly figure)</small>
            <input id="d" type="number" inputMode="decimal" min="0" step="0.5" value={form.d} onChange={(e) => setForm({ ...form, d: e.target.value })} placeholder="e.g. 2" />
          </label>
        </div>
        {error && <p id="c-err" role="alert" style={{ color: "var(--danger)", marginTop: 10 }}>{error}</p>}
        <div style={{ marginTop: 14 }}>
          <button className="btn" type="submit">Find the official generic</button>
        </div>
      </form>

      {parsed && matches && (
        <section aria-live="polite" className="stack" data-testid="check-results">
          <p>
            We read: <strong>{describeComposition(parsed)}</strong> <span className="muted">({parsed.form}{parsed.release !== "immediate" ? `, ${parsed.release} release` : ""})</span>
          </p>
          {banned ? (
            <BannedWarning rule={banned} />
          ) : (
          <>
          {noStrength && (
            <div className="callout warn" role="alert">
              <span>I couldn't find a strength (like “500 mg”) in that text, so I can't call anything an equivalent. Add the strength printed on the strip.</span>
            </div>
          )}

          {matches.exact.length > 0 ? (
            <>
              <h2>Official generic with the same composition</h2>
              {matches.exact.slice(0, 5).map((m) => <Result key={m.id} m={m} price={price} qty={qty} perDay={perDay} />)}
            </>
          ) : (
            !noStrength && (
              <div className="card" data-testid="no-exact">
                <h2>No exact match in our list</h2>
                <p>
                  We don't have an official generic with exactly this ingredient, strength and form yet. If you typed a brand name rather than a composition,{" "}
                  <Link to={`/lookup?q=${encodeURIComponent(c)}`}>try the brand lookup</Link>.
                </p>
                {!tiers.data && (
                  <Link className="btn secondary small" to="/stores?filter=all" data-testid="no-exact-stores">{t("store.findNearby")}</Link>
                )}
              </div>
            )
          )}

          {tiers.data && (
            <section className="stack" data-testid="check-tiers">
              <h2>Every product with exactly this composition</h2>
              <TierView group={tiers.data} referenceId={null} perDay={Number.isFinite(perDay) ? perDay : undefined} />
            </section>
          )}

          <ProbableList items={matches.probable} />
          <SimilarList items={matches.similar} />

          <AskAI
            prompt={buildPrompt({ have: `${describeComposition(parsed)} ${parsed.form}`, havePack, havePrice: Number.isFinite(price) ? price : undefined, medicine: matches.exact[0] ?? matches.probable[0], asOf: asOfText() })}
            searches={[`${describeComposition(parsed)} price`, `${parsed.components.map((x) => x.salt).join(" ")} Jan Aushadhi`]}
          />
          </>
          )}
        </section>
      )}
    </div>
  );
}
