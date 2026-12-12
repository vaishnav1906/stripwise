import { useT } from "../lib/i18n";
import { Link } from "react-router-dom";
import { useTitle } from "../lib/useTitle";

export default function NotFound({ what = "page" }: { what?: string }) {
  const t = useT();
  useTitle(t("notFound.title"));
  return (
    <div className="stack" data-testid="not-found-page">
      <h1>{what === "page" ? t("notFound.page") : t("notFound.medicine")}</h1>
      <p className="muted">{t("notFound.text")}</p>
      <div className="row">
        <Link className="btn" to="/">{t("list.searchMedicines")}</Link>
        <Link className="btn secondary" to="/check">{t("nav.check")}</Link>
      </div>
    </div>
  );
}
