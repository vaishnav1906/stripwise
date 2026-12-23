import { useT } from "../lib/i18n";
import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useTitle } from "../lib/useTitle";

export default function NotFound({ what = "page" }: { what?: string }) {
  const t = useT();
  useTitle(t("notFound.title"));
  // search engines should not keep an address that leads nowhere
  useEffect(() => {
    const tag = document.createElement("meta");
    tag.name = "robots";
    tag.content = "noindex";
    document.head.appendChild(tag);
    return () => tag.remove();
  }, []);
  return (
    <div className="stack" data-testid="not-found-page">
      <h1>{what === "condition" ? t("notFound.condition") : what === "medicine" ? t("notFound.medicine") : t("notFound.page")}</h1>
      <p className="muted">{t("notFound.text")}</p>
      <div className="row">
        <Link className="btn" to="/">{t("list.searchMedicines")}</Link>
        <Link className="btn secondary" to="/check">{t("nav.check")}</Link>
      </div>
    </div>
  );
}
