import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AmountCheck } from "../components/AmountCheck";
import { AskAI } from "../components/AskAI";
import { NumberField } from "../components/NumberField";
import { Flags } from "../components/Flags";
import { ProbableList, SimilarList } from "../components/MatchLists";
import { SavingsSummary } from "../components/SavingsSummary";
import { mustConfirm, packKind, typedNumber, noSavingAt } from "../lib/amount";
import { courtCase } from "../lib/courtCases";
import { asOfText, data } from "../lib/data";
import { findMatches } from "../lib/match";
import { formName, perUnitLabel, priceText } from "../lib/localText";
import { savings } from "../lib/money";
import { addToList, updateItem } from "../lib/myList";
import { describeComposition, parseMedicine } from "../lib/normalise";
import { buildPrompt } from "../lib/prompts";
import type { Form, Medicine, PackUnit, Route } from "../lib/types";
import { unitName, unitNames, useT } from "../lib/i18n";
import { useTitle } from "../lib/useTitle";
import { TierView } from "../components/TierView";
import { LoadFailed } from "../components/LoadFailed";
import { BannedWarning, BanUnchecked, CourtNote, useBanCheck } from "../components/BannedWarning";
import { canonicalKey } from "../lib/canonical";
import { releaseLabel } from "../lib/releaseLabel";
import { shards } from "../lib/shards";
import { useAsync } from "../lib/useAsync";

// drops come in several routes, and ear drops are never the same medicine as eye drops: the route is part of the choice
const FORMS: { value: string; form: Form; route?: Route; label: string; qty: string }[] = [
  { value: "tablet", form: "tablet", label: "Tablet", qty: "tablet" },
  { value: "capsule", form: "capsule", label: "Capsule", qty: "capsule" },
  { value: "syrup", form: "syrup", label: "Syrup", qty: "ml" },
  { value: "suspension", form: "suspension", label: "Suspension", qty: "ml" },
  { value: "solution", form: "solution", label: "Solution", qty: "ml" },
  { value: "drops-eye", form: "drops", route: "eye", label: "Eye drops", qty: "ml" },
  { value: "drops-ear", form: "drops", route: "ear", label: "Ear drops", qty: "ml" },
  { value: "drops-eye-ear", form: "drops", route: "eye/ear", label: "Eye/ear drops", qty: "ml" },
  { value: "drops-nose", form: "drops", route: "nose", label: "Nasal drops", qty: "ml" },
  { value: "drops-oral", form: "drops", route: "oral", label: "Oral drops (by mouth)", qty: "ml" },
  { value: "drops", form: "drops", label: "Other drops", qty: "ml" },
  { value: "injection", form: "injection", label: "Injection", qty: "vial" },
  { value: "ointment", form: "ointment", label: "Ointment", qty: "g" },
  { value: "cream", form: "cream", label: "Cream", qty: "g" },
  { value: "gel", form: "gel", label: "Gel", qty: "g" },
  { value: "inhaler", form: "inhaler", label: "Inhaler", qty: "dose" },
  { value: "powder", form: "powder", label: "Powder or sachet", qty: "sachet" },
];

/** the route picked in the form, unless the typed text already says one ("Ciprofloxacin 0.3% Eye Drops") */
const withRoute = (p: ReturnType<typeof parseMedicine>, route?: Route) => (route && !p.route && p.form === "drops" ? { ...p, route } : p);

/** the locale key for each choice's label */
const FORM_KEY: Record<string, string> = {"tablet": "tablet", "capsule": "capsule", "syrup": "syrup", "suspension": "suspension", "solution": "solution", "drops-eye": "dropsEye", "drops-ear": "dropsEar", "drops-eye-ear": "dropsEyeEar", "drops-nose": "dropsNose", "drops-oral": "dropsOral", "drops": "dropsOther", "injection": "injection", "ointment": "ointment", "cream": "cream", "gel": "gel", "inhaler": "inhaler", "powder": "powder"};

const toNum = (s: string | null) => (s === null || s.trim() === "" || !Number.isFinite(Number(s)) ? NaN : Number(s));

/** `perDay` is the amount given; `confirmed`: the person has said a high one is right (see lib/amount.ts). `unit` is what
 *  the form counted in: an injection is counted in vials, but many official ones are priced per ml. A price per vial is
 *  never compared with one per ml, so the amount is then asked for in the official unit. */
function Result({ m, price, qty: typedQty, perDay: typedPerDay, unit, confirmed }: { m: Medicine; price: number; qty: number; perDay: number; unit: PackUnit; confirmed: boolean }) {
  const sameUnit = m.packUnit === unit;
  const [amount, setAmount] = useState("");
  const qty = sameUnit ? typedQty : (typedNumber(amount, packKind(m.packUnit)) ?? NaN);
  const perDay = sameUnit ? typedPerDay : NaN;
  const s = m.perUnit !== null ? savings({ yourPrice: price, yourQty: qty, officialPerUnit: m.perUnit, perDay: noSavingAt(perDay, m.packUnit) ? null : perDay }) : null;
  const [added, setAdded] = useState(false);
  const t = useT();
  return (
    <article className="card" data-testid="check-match">
      <h3><Link to={`/m/${m.id}`}>{m.name}</Link></h3>
      <p className="small" style={{ marginBottom: 8 }}>
        <span className="price">{priceText(t.lang, m)}</span>
        {m.perUnit !== null && <span className="muted"> · {perUnitLabel(t.lang, m.perUnit, m.packUnit)}</span>}
        <span className="muted"> · {t("check.janCode", { code: m.drugCode })}</span>
      </p>
      <Flags flags={m.flags} />
      {!sameUnit && m.perUnit !== null && Number.isFinite(price) && (
        <div style={{ marginTop: 10 }} data-testid="other-unit">
          <NumberField label={t("check.otherUnit", { unit: unitName(t.lang, m.packUnit), units: unitNames(t.lang, m.packUnit) })} kind={packKind(m.packUnit)} inputMode="decimal" min="0" step="any" value={amount} onChange={(v) => { setAmount(v); setAdded(false); }} />
        </div>
      )}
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
              okPerDay: Number.isFinite(perDay) && confirmed ? perDay : undefined,
              yourPrice: Number.isFinite(price) ? price : undefined,
              yourQty: Number.isFinite(qty) ? qty : undefined,
            });
            setAdded(true);
          }}
        >
          {added ? t("check.added") : t("check.add")}
        </button>
        <Link className="btn secondary small" to={`/m/${m.id}`}>{t("check.details")}</Link>
      </div>
    </article>
  );
}

export default function Check() {
  const t = useT();
  useTitle(t("nav.check"));
  const [params, setParams] = useSearchParams();
  const c = (params.get("c") ?? "").trim();
  const choice = FORMS.find((x) => x.value === params.get("f")) ?? FORMS.find((x) => x.form === params.get("f") && !x.route) ?? FORMS[0];
  const f = choice.form;
  const unit = choice.qty as PackUnit;
  const price = typedNumber(params.get("p") ?? "") ?? NaN;
  const qty = typedNumber(params.get("n") ?? "", packKind(unit)) ?? NaN;
  const perDay = typedNumber(params.get("d") ?? "") ?? NaN;
  const [okPerDay, setOkPerDay] = useState<number | undefined>();
  const confirmed = !mustConfirm(perDay, unit, okPerDay);
  // numbers in a shared link that aren't numbers (or are 0 or less) are left out, and the page says so
  const badParams = (["p", "n", "d"] as const).filter((k) => {
    const v = params.get(k);
    return v !== null && v.trim() !== "" && !(toNum(v) > 0);
  });

  const [form, setForm] = useState({
    c,
    f: choice.value,
    n: params.get("n") ?? "",
    p: params.get("p") ?? "",
    d: params.get("d") ?? "",
  });
  const [error, setError] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (form.c.trim().length < 3) {
      setError(t("check.errorShort"));
      return;
    }
    setError("");
    const next = new URLSearchParams();
    next.set("c", form.c.trim());
    next.set("f", form.f);
    for (const k of ["n", "p", "d"] as const) if (form[k].trim() !== "") next.set(k, form[k].trim());
    setParams(next);
  };

  const parsed = c ? withRoute(parseMedicine(c, f), choice.route) : null;
  const key = parsed ? canonicalKey(parsed) : null;
  const tiers = useAsync(() => (key ? shards.group(key) : Promise.resolve(null)), [key]);
  const matches = parsed ? findMatches(parsed, data.catalog) : null;
  // a combination prohibited in India: warn, and offer no "equivalents" for it
  const { state: banState, ban: banned, retry: retryBan } = useBanCheck(parsed);
  const court = parsed ? courtCase(parsed.components.map((x) => x.salt)) : null;
  // drops with no route can't be matched to anything: say why instead of showing nothing
  const routeNeeded = parsed?.form === "drops" && !parsed.route;
  const noStrength = parsed ? parsed.components.some((x) => !x.strength) && !parsed.total : false;
  // modified release: an official generic is "the same" only with the same release label as typed (SR with SR)
  const typedLabel = parsed?.release === "sustained" ? releaseLabel(c) : null;
  const splitLabel = parsed?.release === "sustained";
  const exact = matches ? matches.exact.filter((m) => !splitLabel || releaseLabel(m.name) === typedLabel) : [];
  const exactOtherRelease = matches && splitLabel ? matches.exact.filter((m) => releaseLabel(m.name) !== typedLabel) : [];
  // a misspelled ingredient ("paracetmol 650"): offer the spelling our list uses
  const corrected = parsed && matches && matches.exact.length === 0 ? data.search.correction(c) : null;
  // a strength typed without its unit ("paracetamol 650"): offer it with mg, never assume it
  const bareNumber = noStrength ? (c.match(/(?:^|\s)(\d+(?:\.\d+)?)(?=\s*(?:$|\+|,|\s))/)?.[1] ?? null) : null;
  const addUnit = (text: string) =>
    bareNumber ? text.replace(new RegExp(`(^|\\s)${bareNumber.replace(".", "\\.")}(?=\\s*(?:$|\\+|,|\\s))`), `$1${bareNumber} mg`) : text;
  const withUnit = bareNumber ? addUnit(c) : null;
  // both at once ("paracetmol 650"): one suggestion with the spelling and the unit
  const suggestion = corrected ? addUnit(corrected) : null;
  const checkLink = (text: string) => {
    const next = new URLSearchParams(params);
    next.set("c", text);
    return `/check?${next.toString()}`;
  };
  const formUnit = (FORMS.find((x) => x.value === form.f)?.qty ?? "tablet") as PackUnit;
  const qtyLabel = t(`check.qty.${formUnit}`);
  const havePack = Number.isFinite(qty) ? `${qty} per pack` : undefined;

  return (
    <div className="stack">
      <h1>{t("nav.check")}</h1>
      <p><Link className="btn secondary" to="/photo">{t("check.photoInstead")}</Link></p>
      <p className="muted">{t("check.intro")}</p>

      <form className="card" onSubmit={submit} noValidate>
        <div className="grid two">
          <label className="field" htmlFor="c" style={{ gridColumn: "1 / -1" }}>
            {t("check.composition")}
            <small>{t("check.compositionHelp")}</small>
            <input id="c" type="text" value={form.c} onChange={(e) => setForm({ ...form, c: e.target.value })} placeholder={t("check.placeholder")} autoComplete="off" aria-describedby={error ? "c-err" : undefined} aria-invalid={error ? true : undefined} />
          </label>
          <label className="field" htmlFor="f">
            {t("check.whatIsIt")}
            <select id="f" value={form.f} onChange={(e) => setForm({ ...form, f: e.target.value })}>
              {FORMS.map((x) => <option key={x.value} value={x.value}>{t(`check.form.${FORM_KEY[x.value]}`)}</option>)}
            </select>
          </label>
          <NumberField id="n" label={qtyLabel} kind={packKind(formUnit)} inputMode="decimal" min="1" step={packKind(formUnit) === "whole" ? "1" : "any"} value={form.n} onChange={(n) => setForm({ ...form, n })} placeholder="e.g. 10" />
          <NumberField id="p" label={t("check.price")} inputMode="decimal" min="0" step="0.01" value={form.p} onChange={(p) => setForm({ ...form, p })} placeholder="e.g. 30" />
          <NumberField id="d" label={<>{t("check.perDay")} <small>{t("check.perDayHelp")}</small></>} inputMode="decimal" min="0" step="0.5" value={form.d} onChange={(d) => setForm({ ...form, d })} placeholder="e.g. 2" />
        </div>
        {error && <p id="c-err" role="alert" style={{ color: "var(--danger)", marginTop: 10 }}>{error}</p>}
        <div style={{ marginTop: 14 }}>
          <button className="btn" type="submit">{t("check.submit")}</button>
        </div>
      </form>

      {badParams.length > 0 && (
        <div className="callout warn" role="alert" data-testid="check-bad-params">
          <span>{t("check.badParams", { fields: badParams.map((k) => `${t(`check.param.${k}`)} (“${params.get(k)}”)`).join(", ") })}</span>
        </div>
      )}

      {parsed && matches && (
        <section aria-live="polite" className="stack" data-testid="check-results">
          <p>
            {t("check.weRead")} <strong>{describeComposition(parsed)}</strong> <span className="muted">({formName(t.lang, parsed.form)}{parsed.release !== "immediate" ? `, ${t(`release.${parsed.release}`)}` : ""})</span>
          </p>
          {banned ? (
            <BannedWarning ban={banned} />
          ) : banState === "failed" ? (
            <BanUnchecked retry={retryBan} />
          ) : banState === "loading" ? (
            <p className="muted" role="status" data-testid="ban-checking">{t("common.loading")}</p>
          ) : (
          <>
          {routeNeeded && (
            <div className="callout warn" role="alert" data-testid="route-needed">
              <span>{t("check.routeNeeded")}</span>
            </div>
          )}
          {suggestion && (
            <p className="callout" data-testid="check-did-you-mean">
              <span>{t("check.didYouMean")} <Link to={checkLink(suggestion!)} onClick={() => setForm({ ...form, c: suggestion! })}>{suggestion}</Link>?</span>
            </p>
          )}
          {noStrength && (
            <div className="callout warn" role="alert" data-testid="check-no-strength">
              <span>
                {bareNumber && withUnit ? (
                  <>
                    {t("check.noUnit", { num: bareNumber })}
                    {!suggestion && (
                      <>
                        {" "}
                        <Link to={checkLink(withUnit)} onClick={() => setForm({ ...form, c: withUnit })} data-testid="check-add-unit">{t("check.useUnit", { text: withUnit })}</Link>
                      </>
                    )}
                  </>
                ) : (
                  t("check.noStrength")
                )}
              </span>
            </div>
          )}

          <AmountCheck perDay={Number.isFinite(perDay) ? perDay : null} unit={unit} confirmed={okPerDay} onConfirm={setOkPerDay} unitPrice={price / qty} />

          {!tiers.data && court && <CourtNote court={court} />}

          {exact.length > 0 ? (
            <>
              <h2>{t("check.officialSame")}</h2>
              {exact.slice(0, 5).map((m) => <Result key={m.id} m={m} price={price} qty={qty} perDay={perDay} unit={unit} confirmed={confirmed} />)}
            </>
          ) : (
            !noStrength && (
              <div className="card" data-testid="no-exact">
                <h2>{t("check.noExactTitle")}</h2>
                <p>
                  {t("check.noExactText")}{" "}
                  <Link to={`/lookup?q=${encodeURIComponent(c)}`}>{t("check.tryLookup")}</Link>
                </p>
                {!tiers.data && !court && (
                  <Link className="btn secondary small" to="/stores?filter=all" data-testid="no-exact-stores">{t("store.findNearby")}</Link>
                )}
              </div>
            )
          )}

          {exactOtherRelease.length > 0 && (
            <section className="card stack" data-testid="check-other-release">
              <h2 style={{ margin: 0 }}>{t("check.otherRelease")}</h2>
              <p className="callout warn small" role="note" style={{ margin: 0 }}>
                <span>{typedLabel ? t("tiers.otherReleaseNote", { label: typedLabel }) : t("tiers.otherReleaseNoteNoLabel")}</span>
              </p>
              <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0 }}>
                {exactOtherRelease.slice(0, 5).map((m) => (
                  <li key={m.id}>
                    <Link to={`/m/${m.id}`}>{m.name}</Link>{" "}
                    <span className="chip" data-testid="release-label">{releaseLabel(m.name) ?? t("tiers.labelNone")}</span>{" "}
                    <span className="small muted">{priceText(t.lang, m)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {tiers.error && <LoadFailed text={t("load.brands")} onRetry={tiers.retry} testId="tiers-failed" />}
          {tiers.data && (
            <section className="stack" data-testid="check-tiers">
              <h2>{t("check.everyProduct")}</h2>
              <TierView group={tiers.data} referenceId={null} perDay={Number.isFinite(perDay) && !noSavingAt(perDay, unit) && tiers.data.products.every((p) => p.unitType === unit) ? perDay : undefined} releaseLabel={typedLabel} />
            </section>
          )}

          <ProbableList items={matches.probable} />
          <SimilarList items={matches.similar} />

          <AskAI
            prompt={buildPrompt({ have: `${describeComposition(parsed)} ${parsed.form}`, havePack, havePrice: Number.isFinite(price) ? price : undefined, medicine: exact[0] ?? matches.probable[0], asOf: asOfText() })}
            searches={[`${describeComposition(parsed)} price`, `${parsed.components.map((x) => x.salt).join(" ")} Jan Aushadhi`]}
          />
          </>
          )}
        </section>
      )}
    </div>
  );
}
