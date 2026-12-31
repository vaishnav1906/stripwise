import { unitName, useT } from "../lib/i18n";
import { Check, ListPlus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AskAI } from "../components/AskAI";
import { Flags } from "../components/Flags";
import { SimilarList } from "../components/MatchLists";
import { SavingsCalculator, type CalcValues } from "../components/SavingsCalculator";
import { packKind, typedNumber, usablePerDay } from "../lib/amount";
import { asOfText, data } from "../lib/data";
import { findMatches } from "../lib/match";
import { formName, groupName, packText, perUnitLabel, priceText } from "../lib/localText";
import { addToList, removeFromList, updateItem } from "../lib/myList";
import { describeComposition, DEVICE_GROUP } from "../lib/normalise";
import { buildPrompt, medicineSearches } from "../lib/prompts";
import { useMyList } from "../lib/useMyList";
import { useTitle } from "../lib/useTitle";
import NotFound from "./NotFound";
import { TierView } from "../components/TierView";
import { LoadFailed } from "../components/LoadFailed";
import { ScheduleNote } from "../components/ScheduleNote";
import { BannedWarning, BanUnchecked, useBanCheck } from "../components/BannedWarning";
import { shards } from "../lib/shards";
import { useAsync } from "../lib/useAsync";

export default function MedicinePage() {
  const { id = "" } = useParams();
  const m = data.byId.get(id);
  const t = useT();
  useTitle(m ? m.name : t("notFound.medicine"));
  const list = useMyList();
  const [values, setValues] = useState<CalcValues>({ price: "", qty: m?.packQty ? String(m.packQty) : "", perDay: "" });
  const key = m?.canonicalKey ?? null;
  const tiers = useAsync(() => (key ? shards.group(key) : Promise.resolve(null)), [key]);
  const { state: banState, ban: banned, retry: retryBan } = useBanCheck(m?.parsed ?? null);
  if (!m) return <NotFound what="medicine" />;

  const inList = list.some((i) => i.id === m.id);
  const matches = findMatches(m.parsed, data.catalog, m.id);

  const save = () => {
    addToList(m.id);
    const perDay = typedNumber(values.perDay);
    updateItem(m.id, {
      perDay,
      okPerDay: perDay !== undefined && values.okPerDay === perDay ? perDay : undefined,
      yourPrice: typedNumber(values.price),
      yourQty: typedNumber(values.qty, packKind(m.packUnit)),
    });
  };

  // a needle or a blood pressure monitor has no ingredients to show, look up or ask about, and no prescription schedule
  const device = m.group === DEVICE_GROUP;
  const composition = describeComposition(m.parsed);
  const issue = `https://github.com/vaishnav1906/stripwise/issues/new?title=${encodeURIComponent(`Wrong match or price: ${m.name}`)}&body=${encodeURIComponent(`Medicine: ${m.name} (${m.id})\n\nWhat looks wrong:\n`)}`;

  return (
    <div className="stack">
      <p className="small">
        <Link to="/">← {t("search.title")}</Link>
      </p>
      <header>
        <h1 style={{ marginBottom: 8 }}>{m.name}</h1>
        <div className="row">
          <span className="chip brand">{groupName(t.lang, m.group)}</span>
          <span className="chip">{formName(t.lang, m.parsed.form)}</span>
          {m.parsed.release !== "immediate" && <span className="chip">{t(`release.${m.parsed.release}`)}</span>}
        </div>
      </header>

      <Flags flags={m.flags} />

      {banned && <BannedWarning ban={banned} />}
      {banState === "failed" && <BanUnchecked retry={retryBan} />}

      {!device && <ScheduleNote salts={m.parsed.components.map((c) => c.salt)} form={m.parsed.form} />}

      <section className="card" aria-labelledby="official">
        <h2 id="official">{t("med.official")}</h2>
        <dl className="kv">
          {!device && (
            <>
              <dt>{t("med.composition")}</dt>
              <dd>{composition}</dd>
            </>
          )}
          <dt>{t("med.pack")}</dt>
          <dd>{packText(t.lang, m.unitSize)}</dd>
          <dt>{t("med.price")}</dt>
          <dd className="price" data-testid="price">{priceText(t.lang, m)}</dd>
          {m.perUnit !== null && (
            <>
              <dt>{t("med.per", { unit: unitName(t.lang, m.packUnit) })}</dt>
              <dd className="price" data-testid="per-unit">{perUnitLabel(t.lang, m.perUnit, m.packUnit)}</dd>
            </>
          )}
          <dt>{t("med.code")}</dt>
          <dd>{m.drugCode}</dd>
        </dl>
        <p className="small muted" style={{ marginBottom: 0 }}>
          {t("med.source", { date: asOfText(t.lang) })}
        </p>
      </section>

      <SavingsCalculator m={m} values={values} onChange={setValues} />

      <div className="row">
        {inList ? (
          <>
            <span className="chip brand"><Check size={14} aria-hidden="true" /> {t("med.inList")}</span>
            <Link className="btn secondary small" to="/list">{t("med.viewList")}</Link>
            <button className="btn danger small" type="button" onClick={() => removeFromList(m.id)}>
              <Trash2 size={16} aria-hidden="true" /> {t("list.remove")}
            </button>
          </>
        ) : (
          <button className="btn" type="button" onClick={save} data-testid="add-to-list">
            <ListPlus size={18} aria-hidden="true" /> {t("check.add")}
          </button>
        )}
      </div>

      {matches.exact.length > 0 && (
        <section data-testid="exact-others">
          <h2>{t("med.otherPacks")}</h2>
          <ul className="result-list">
            {matches.exact.map((o) => (
              <li key={o.id}>
                <Link className="card med" to={`/m/${o.id}`}>
                  <strong>{o.name}</strong> <span className="muted">· {priceText(t.lang, o)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tiers.error && banState !== "failed" && <LoadFailed text={t("load.brands")} onRetry={tiers.retry} testId="tiers-failed" />}
      {tiers.data && tiers.data.products.length > 1 && banState === "done" && (
        <section className="stack">
          <h2>{t("med.brands")}</h2>
          <TierView group={tiers.data} referenceId={tiers.data.products.some((p) => p.id === m.id) ? m.id : null} perDay={usablePerDay(values, m.packUnit)} />
        </section>
      )}

      <SimilarList items={matches.similar} />

      {!device && <AskAI
        prompt={buildPrompt({ have: `${composition} ${m.parsed.form}`, medicine: m, asOf: asOfText() })}
        searches={medicineSearches(m)}
      />}

      <p className="small muted">
        {t("med.wrong")}{" "}
        <a href={issue} target="_blank" rel="noopener noreferrer">
          {t("med.tellUs")}
        </a>{" "}
        <span data-testid="github-note">{t("common.githubNote")}</span>. {t("med.howMatch")} <Link to="/about#matching">{t("med.howMatchLink")}</Link>.
      </p>
    </div>
  );
}
