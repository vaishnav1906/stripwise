import { Link } from "react-router-dom";
import { StripDiagram } from "../components/StripDiagram";
import { useT } from "../lib/i18n";
import { useTitle } from "../lib/useTitle";

export default function ReadStrip() {
  const t = useT();
  useTitle(t("strip.title"));
  return (
    <div className="stack" data-testid="strip-guide">
      <h1>{t("strip.title")}</h1>
      <p className="muted">{t("strip.lead")}</p>
      <StripDiagram />

      <section className="card">
        <h2>{t("strip.front")}</h2>
        <ul>
          <li>{t("strip.brand")}</li>
          <li>{t("strip.composition")}</li>
        </ul>
        <h2>{t("strip.back")}</h2>
        <ul>
          <li>{t("strip.mrp")}</li>
          <li>{t("strip.batch")}</li>
          <li>{t("strip.maker")}</li>
        </ul>
        <p className="muted small" style={{ marginBottom: 0 }}>{t("strip.note")}</p>
      </section>

      <div className="row">
        <Link className="btn" to="/check">{t("strip.check")}</Link>
        <Link className="btn secondary" to="/">{t("strip.search")}</Link>
      </div>
    </div>
  );
}
