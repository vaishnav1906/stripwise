import { AlertTriangle } from "lucide-react";
import { useT } from "../lib/i18n";
import { formatStrengthList } from "../lib/match";
import type { Medicine } from "../lib/types";
import { MedicineCard } from "./MedicineCard";

/** Same ingredient, but NOT interchangeable: shown only so people can see the difference, clearly labelled. */
export function SimilarList({ items, title }: { items: Medicine[]; title?: string }) {
  const t = useT();
  if (items.length === 0) return null;
  return (
    <details className="card" data-testid="similar">
      <summary>
        {title ?? t("match.similarTitle")} ({items.length})
      </summary>
      <div className="callout warn" style={{ margin: "10px 0" }}>
        <AlertTriangle size={18} aria-hidden="true" />
        <span>{t("match.notInterchangeable")}</span>
      </div>
      <ul className="result-list">
        {items.slice(0, 30).map((m) => (
          <li key={m.id}>
            <MedicineCard m={m} note={formatStrengthList(m)} />
          </li>
        ))}
      </ul>
    </details>
  );
}

export function ProbableList({ items }: { items: Medicine[] }) {
  const t = useT();
  if (items.length === 0) return null;
  return (
    <section data-testid="probable">
      <h2>{t("match.probableTitle")}</h2>
      <div className="callout warn">
        <AlertTriangle size={18} aria-hidden="true" />
        <span>{t("match.probableText")}</span>
      </div>
      <ul className="result-list" style={{ marginTop: 10 }}>
        {items.map((m) => (
          <li key={m.id}>
            <MedicineCard m={m} />
          </li>
        ))}
      </ul>
    </section>
  );
}
