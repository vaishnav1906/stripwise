import { Link } from "react-router-dom";
import { useT } from "../lib/i18n";

/**
 * The three kinds of medicine, for anyone wondering why the same medicine has so many prices:
 * the original (patented) brand, branded generics, and generics.
 */
export function MedicineKinds({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const kinds = [1, 2, 3] as const;
  return (
    <section className="kinds reveal" id="kinds" aria-labelledby="kinds-title" data-testid="medicine-kinds">
      <p className="eyebrow">{t("kinds.eyebrow")}</p>
      <h2 id="kinds-title">{t("kinds.title")}</h2>
      {!compact && <p className="muted" style={{ maxWidth: "60ch" }}>{t("kinds.lead")}</p>}
      <ol className="kinds-list">
        {kinds.map((k) => (
          <li key={k} data-kind={k}>
            <span className="kind-n" aria-hidden="true">{k}</span>
            <h3>{t(`kinds.k${k}.title`)}</h3>
            <p>{t(`kinds.k${k}.text`)}</p>
            <p className="small kind-eg">{t(`kinds.k${k}.example`)}</p>
          </li>
        ))}
      </ol>
      <p className="kinds-why">{t("kinds.why")}</p>
      {!compact && (
        <p className="small muted">
          {t("kinds.quality")} <Link to="/conditions">{t("kinds.byCondition")} →</Link>
        </p>
      )}
    </section>
  );
}
