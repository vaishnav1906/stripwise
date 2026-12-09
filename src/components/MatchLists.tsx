import { AlertTriangle } from "lucide-react";
import { formatStrengthList } from "../lib/match";
import type { Medicine } from "../lib/types";
import { MedicineCard } from "./MedicineCard";

/** Same ingredient, but NOT interchangeable: shown only so people can see the difference, clearly labelled. */
export function SimilarList({ items, title = "Same ingredient, different strength or form" }: { items: Medicine[]; title?: string }) {
  if (items.length === 0) return null;
  return (
    <details className="card" data-testid="similar">
      <summary>
        {title} ({items.length})
      </summary>
      <div className="callout warn" style={{ margin: "10px 0" }}>
        <AlertTriangle size={18} aria-hidden="true" />
        <span>These are NOT interchangeable with the medicine above. A different strength, form or release type is a different medicine.</span>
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
  if (items.length === 0) return null;
  return (
    <section data-testid="probable">
      <h2>Probably the same: check the strengths</h2>
      <div className="callout warn">
        <AlertTriangle size={18} aria-hidden="true" />
        <span>
          Same ingredients and the same total strength, but the list doesn't spell out each part. Compare the strength of each
          ingredient on your strip before you rely on this.
        </span>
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
