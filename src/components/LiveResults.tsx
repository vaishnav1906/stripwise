import { Link } from "react-router-dom";
import { data } from "../lib/data";
import type { LookupMatch } from "../lib/lookupClient";
import { findMatches } from "../lib/match";
import { perUnitText, rupees, rupeesShort, savings } from "../lib/money";
import { describeComposition, findForm, parseMedicine } from "../lib/normalise";
import { SavingsSummary } from "./SavingsSummary";

/** What the pharmacy lists, next to the official generic with the SAME composition (if our list has one). */
export function LiveResults({ matches, source, at }: { matches: LookupMatch[]; source: string; at?: string }) {
  return (
    <div className="stack" data-testid="live-results">
      <div className="callout">
        <span>
          Read live from {source}
          {at ? ` at ${new Date(at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}` : ""}. These prices are the
          pharmacy's own listing right now and are <strong>not verified</strong>. The official generic below is from our list.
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
              {m.pack && (<><dt>Pack</dt><dd>{m.pack}</dd></>)}
              {m.listedPrice !== undefined && (
                <>
                  <dt>Listed price</dt>
                  <dd>
                    {rupees(m.listedPrice)}
                    {m.listedPerUnit !== undefined && <span className="muted"> ({rupeesShort(m.listedPerUnit)} each)</span>}
                    {m.mrp !== undefined && <span className="muted"> · MRP {rupees(m.mrp)}</span>}
                  </dd>
                </>
              )}
              {m.composition && (<><dt>Composition</dt><dd>{m.composition}{parsed && <span className="muted"> → we read: {describeComposition(parsed)}</span>}</dd></>)}
            </dl>
            {parsed ? (
              official ? (
                <div style={{ marginTop: 12 }}>
                  <p className="small" style={{ marginBottom: 6 }}>
                    <strong>Official generic with the same composition:</strong>{" "}
                    <Link to={`/m/${official.id}`}>{official.name}</Link> · {official.mrp > 0 ? `${rupees(official.mrp)} for ${official.unitSize}` : "price still being processed"}
                    {official.perUnit !== null && <> ({perUnitText(official.perUnit, official.packUnit)})</>}
                  </p>
                  {s && official.perUnit && <SavingsSummary s={s} unit={official.packUnit} officialPerUnit={official.perUnit} />}
                </div>
              ) : (
                <p className="small muted" style={{ marginTop: 12 }}>
                  {found && found.similar.length > 0
                    ? "Our list has this ingredient, but not in this exact strength and form, so nothing is offered as an equivalent."
                    : "No official generic with this composition is in our list yet."}
                </p>
              )
            ) : (
              <p className="small muted" style={{ marginTop: 12 }}>The composition couldn't be read, so no official generic is suggested.</p>
            )}
            <p className="small muted" style={{ marginBottom: 0 }}>
              <a href={m.url} target="_blank" rel="noopener noreferrer">
                See it on {m.source}
              </a>
            </p>
          </article>
        );
      })}
    </div>
  );
}
