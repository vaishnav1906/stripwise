import { liveLookupEnabled } from "../lib/lookupClient";
import { useAsync } from "../lib/useAsync";
import { Fragment, useEffect, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { asOfText, data } from "../lib/data";
import { useT } from "../lib/i18n";
import { BRANDS_CREDIT, monthLabel } from "../lib/sources";
import { useTitle } from "../lib/useTitle";

const REPO = "https://github.com/vaishnav1906/stripwise";

/** Puts elements into a translated sentence at its {name} placeholders. */
function fill(text: string, parts: Record<string, ReactNode>): ReactNode {
  return text.split(/\{(\w+)\}/).map((s, i) => (i % 2 ? <Fragment key={i}>{s in parts ? parts[s] : `{${s}}`}</Fragment> : s));
}

export default function About() {
  const t = useT();
  const live = useAsync(() => liveLookupEnabled(), []);
  useTitle(t("about.pageTitle"));
  const { hash } = useLocation();
  // jump to a section (/about#data) once the page is drawn
  useEffect(() => {
    if (!hash) return;
    document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  const external = (href: string, text: ReactNode) => (
    <a href={href} target="_blank" rel="noopener noreferrer">{text}</a>
  );

  return (
    <div className="stack">
      <h1>{t("about.title")}</h1>
      <p className="lead muted">{t("about.lead")}</p>

      <section className="card" id="data">
        <h2>{t("about.data.title")}</h2>
        <p>
          {fill(t("about.data.pmbi", { count: data.meta.count.toLocaleString("en-IN") }), {
            date: <strong>{asOfText(t.lang)}</strong>,
            link: external(data.meta.sourceUrl, t("about.data.officialList")),
          })}
        </p>
        <p>
          {fill(t("about.data.brands", { author: BRANDS_CREDIT.author, changes: t("source.changes"), licenceName: BRANDS_CREDIT.licence }), {
            dataset: external(BRANDS_CREDIT.url, BRANDS_CREDIT.name),
            licence: external(BRANDS_CREDIT.licenceUrl, BRANDS_CREDIT.licence),
            label: <strong>{t("source.listedMrp", { month: monthLabel(BRANDS_CREDIT.asOf, t.lang) })}</strong>,
          })}
        </p>
        <p className="small muted" style={{ marginBottom: 0 }}>{t("about.data.note")}</p>
      </section>

      <section className="card" id="matching">
        <h2>{t("about.match.title")}</h2>
        <p>{fill(t("about.match.intro"), { equivalent: <strong>{t("about.match.equivalent")}</strong> })}</p>
        <ol>
          <li>{t("about.match.ingredient")}</li>
          <li>{t("about.match.strength")}</li>
          <li>{t("about.match.form")}</li>
          <li>{t("about.match.release")}</li>
        </ol>
        <p>{fill(t("about.match.rest"), { notInterchangeable: <em>{t("about.match.notInterchangeable")}</em> })}</p>
        <p className="small muted" style={{ marginBottom: 0 }}>{t("about.match.caution")}</p>
      </section>

      <section className="card" id="live">
        <h2>{t("about.live.title")}</h2>
        {/* says so when it is off, rather than promising something nobody can use */}
        {!live.loading && live.data !== true && <p className="callout" data-testid="live-off">{t("about.live.off")}</p>}
        <p>{t("about.live.text")}</p>
        <ul>
          <li>{fill(t("about.live.robots"), { robots: <code>robots.txt</code>, bot: <code>StripWiseBot</code> })}</li>
          <li>{fill(t("about.live.unverified"), { notVerified: <strong>{t("live.notVerified")}</strong> })}</li>
          <li>{t("about.live.sorry")}</li>
          <li>{t("about.live.kept")}</li>
        </ul>
      </section>

      <section className="card" id="accessibility">
        <h2>{t("about.a11y.title")}</h2>
        <p>{fill(t("about.a11y.text"), { link: external(`${REPO}/issues/new`, t("about.a11y.tellUs")) })}</p>
      </section>

      <section className="card" id="privacy">
        <h2>{t("nav.privacy")}</h2>
        <p>{fill(t("about.privacy.full"), { link: <Link to="/privacy">{t("about.privacy.readFull")}</Link> })}</p>
        <ul>
          <li>{t("about.privacy.noTracking")}</li>
          <li>{t("about.privacy.photos")}</li>
          <li>{t("about.privacy.question")}</li>
          <li>{t("about.privacy.lookup")}</li>
          <li>{t("about.privacy.stores")}</li>
          <li>{t("about.privacy.saved")}</li>
        </ul>
      </section>

      <section className="card" id="safety">
        <h2>{t("about.safety.title")}</h2>
        <p>{fill(t("about.safety.text"), { link: <Link to="/list/print">{t("about.safety.listLink")}</Link> })}</p>
      </section>

      <section className="card">
        <h2>{t("about.wrong.title")}</h2>
        <p style={{ marginBottom: 0 }}>
          {fill(t("about.wrong.text"), {
            issue: external(`${REPO}/issues/new`, t("about.wrong.openIssue")),
            repo: external(REPO, "github.com/vaishnav1906/stripwise"),
          })}{" "}
          <span className="small muted" data-testid="github-note">{t("common.githubNote")}</span>
        </p>
      </section>
    </div>
  );
}
