import { Fragment, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { data } from "../lib/data";
import { useT } from "../lib/i18n";
import type { LookupMatch } from "../lib/lookupClient";
import { findMatches } from "../lib/match";
import { packText, perUnitLabel } from "../lib/localText";
import { rupees, rupeesPerUnit, savings } from "../lib/money";
import { describeComposition, findForm, parseMedicine } from "../lib/normalise";
import { SavingsSummary } from "./SavingsSummary";
import { BannedWarning, BanUnchecked, useBanCheck } from "./BannedWarning";
import type { Parsed } from "../lib/types";

/** A composition that is banned, or under review for a ban, is never compared: the notice is shown instead of the
 *  official generic and the saving. Nothing is shown until the rules have loaded. */
function BanGate({ parsed, children }: { parsed: Parsed; children: ReactNode }) {
  const { state, ban, retry } = useBanCheck(parsed);
  if (state === "loading") return null;
  if (state === "failed") return <BanUnchecked retry={retry} />;
  return ban ? <div style={{ marginTop: 12 }}><BannedWarning ban={ban} /></div> : <>{children}</>;
}

/** Puts elements into a translated sentence at its {name} placeholders. */
function fill(text: string, parts: Record<string, ReactNode>): ReactNode {
  return text.split(/\{(\w+)\}/).map((s, i) => (i % 2 ? <Fragment key={i}>{s in parts ? parts[s] : `{${s}}`}</Fragment> : s));
}

/** What the pharmacy lists, next to the official generic with the SAME composition (if our list has one). */
export function LiveResults({ matches, source, at }: { matches: LookupMatch[]; source: string; at?: string }) {
  const t = useT();
  const notVerified = { notVerified: <strong>{t("live.notVerified")}</strong> };
  return (
    <div className="stack" data-testid="live-results">
      <div className="callout">
        <span>
          {at
            ? fill(t("live.readFromAt", { source, time: new Date(at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) }), notVerified)
            : fill(t("live.readFrom", { source }), notVerified)}
        </span>
      </div>
      {matches.map((m) => {
        const form = findForm(m.brand)?.form ?? "tablet";
        const parsed = m.composition ? parseMedicine(m.composition, form) : null;
        const found = parsed ? findMatches(parsed, data.catalog) : null;
        const official = found?.exact[0] ?? null;
        const s = official?.perUnit && m.listedPerUnit ? savings({ yourPrice: m.listedPerUnit, yourQty: 1, officialPerUnit: official.perUnit }) : null;
        return (
          <article key={m.url} className="card" data-testid="live-match">
            <h3>{m.brand}</h3>
            <dl className="kv small">
              {m.pack && (<><dt>{t("med.pack")}</dt><dd>{m.pack}</dd></>)}
              {m.listedPrice !== undefined && (
                <>
                  <dt>{t("live.listedPrice")}</dt>
                  <dd>
                    {rupees(m.listedPrice)}
                    {m.listedPerUnit !== undefined && <span className="muted"> {t("live.each", { price: rupeesPerUnit(m.listedPerUnit) })}</span>}
                    {m.mrp !== undefined && <span className="muted"> · MRP {rupees(m.mrp)}</span>}
                  </dd>
                </>
              )}
              {m.composition && (<><dt>{t("med.composition")}</dt><dd>{m.composition}{parsed && <span className="muted"> {t("live.weRead", { composition: describeComposition(parsed) })}</span>}</dd></>)}
            </dl>
            {parsed ? (
              <BanGate parsed={parsed}>{official ? (
                <div style={{ marginTop: 12 }}>
                  <p className="small" style={{ marginBottom: 6 }}>
                    <strong>{t("live.officialSame")}</strong>{" "}
                    <Link to={`/m/${official.id}`}>{official.name}</Link> · {official.mrp > 0 ? t("tiers.for", { price: rupees(official.mrp), pack: packText(t.lang, official.unitSize) }) : t("live.priceProcessing")}
                    {official.perUnit !== null && <> ({perUnitLabel(t.lang, official.perUnit, official.packUnit)})</>}
                  </p>
                  {s && official.perUnit && <SavingsSummary s={s} unit={official.packUnit} officialPerUnit={official.perUnit} />}
                </div>
              ) : (
                <p className="small muted" style={{ marginTop: 12 }}>
                  {found && found.similar.length > 0
                    ? t("live.notExact")
                    : t("live.noGeneric")}
                </p>
              )}</BanGate>
            ) : (
              <p className="small muted" style={{ marginTop: 12 }}>{t("live.unreadable")}</p>
            )}
            <p className="small muted" style={{ marginBottom: 0 }}>
              <a href={m.url} target="_blank" rel="noopener noreferrer">
                {t("live.seeOn", { source: m.source })}
              </a>
            </p>
          </article>
        );
      })}
    </div>
  );
}
