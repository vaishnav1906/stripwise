import { Fragment, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { asOfText, data } from "../lib/data";
import { useT } from "../lib/i18n";
import { groupName } from "../lib/localText";
import { BRANDS_CREDIT, PMBI_CREDIT, monthLabel } from "../lib/sources";
import { useTitle } from "../lib/useTitle";

/** Puts elements into a translated sentence at its {name} placeholders. */
function fill(text: string, parts: Record<string, ReactNode>): ReactNode {
  return text.split(/\{(\w+)\}/).map((s, i) => (i % 2 ? <Fragment key={i}>{s in parts ? parts[s] : `{${s}}`}</Fragment> : s));
}

export default function Coverage() {
  const t = useT();
  useTitle(t("nav.coverage"));
  const total = data.catalog.length;
  const priced = data.catalog.filter((m) => m.mrp > 0).length;

  return (
    <div className="stack">
      <h1>{t("nav.coverage")}</h1>
      <div className="callout warn">
        <span>
          {fill(t("coverage.callout"), { range: <strong>{t("coverage.range")}</strong>, check: <Link to="/check">{t("nav.check")}</Link> })}
        </span>
      </div>

      <section className="grid two">
        <div className="stat"><div className="big" data-testid="cov-total">{total.toLocaleString("en-IN")}</div>{t("coverage.statTotal")}</div>
        <div className="stat"><div className="big" data-testid="cov-priced">{priced.toLocaleString("en-IN")}</div>{t("coverage.statPriced")}</div>
        <div className="stat"><div className="big">{data.groups.length}</div>{t("coverage.statGroups")}</div>
        <div className="stat"><div className="big" style={{ fontSize: "1.2rem" }}>{asOfText(t.lang)}</div>{t("coverage.statDownloaded")}</div>
      </section>

      <section className="card">
        <h2>{t("coverage.byGroup")}</h2>
        <div className="table-scroll">
          <table data-testid="coverage-table">
            <thead>
              <tr><th scope="col">{t("coverage.colGroup")}</th><th scope="col" className="num">{t("coverage.colMedicines")}</th><th scope="col" className="num">{t("coverage.colPriced")}</th><th scope="col">{t("coverage.colForms")}</th></tr>
            </thead>
            <tbody>
              {data.groups.map((g) => (
                <tr key={g.group}>
                  <th scope="row" style={{ textTransform: "none", letterSpacing: 0, fontSize: "0.95rem", color: "var(--text)" }}>{groupName(t.lang, g.group)}</th>
                  <td className="num">{g.total}</td>
                  <td className="num">{g.priced}</td>
                  <td className="small muted">{[...g.forms.entries()].sort((a, b) => b[1] - a[1]).map(([f, n]) => `${f} ${n}`).join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small muted" style={{ marginBottom: 0 }}>
          {t("coverage.noPriceNote")}
        </p>
      </section>

      <section className="card" id="sources" data-testid="sources">
        <h2>{t("coverage.sourcesTitle")}</h2>
        <ul>
          <li>
            <strong>{t("coverage.pmbiLabel")}</strong>{" "}
            {fill(t("coverage.pmbiSource", { author: PMBI_CREDIT.author, date: asOfText(t.lang) }), {
              name: <a href={PMBI_CREDIT.url} target="_blank" rel="noopener noreferrer">{PMBI_CREDIT.name}</a>,
            })}
          </li>
          <li>
            <strong>{t("coverage.brandsLabel")}</strong>{" "}
            {fill(
              t("coverage.brandsSource", {
                author: BRANDS_CREDIT.author,
                label: t("source.listedMrp", { month: monthLabel(BRANDS_CREDIT.asOf, t.lang) }),
                changes: t("source.changes"),
                licenceName: BRANDS_CREDIT.licence,
              }),
              {
                name: <a href={BRANDS_CREDIT.url} target="_blank" rel="noopener noreferrer">{BRANDS_CREDIT.name}</a>,
                licence: <a href={BRANDS_CREDIT.licenceUrl} target="_blank" rel="noopener noreferrer">{BRANDS_CREDIT.licence}</a>,
              },
            )}
          </li>
        </ul>
        <p className="small muted" style={{ marginBottom: 0 }}>
          {t("coverage.independent")}
        </p>
      </section>
    </div>
  );
}
