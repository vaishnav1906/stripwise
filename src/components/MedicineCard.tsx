import { Link } from "react-router-dom";
import { perUnitText, rupees } from "../lib/money";
import type { Medicine } from "../lib/types";

export function priceText(m: Medicine): string {
  return m.mrp > 0 ? `${rupees(m.mrp)} for ${m.unitSize}` : "Price still being processed";
}

export function MedicineCard({ m, note }: { m: Medicine; note?: string }) {
  return (
    <Link to={`/m/${m.id}`} className="card med" data-testid="medicine-card">
      <h3>{m.name}</h3>
      <div className="row small">
        <span className="chip">{m.group}</span>
        <span className="chip">{m.parsed.form}</span>
        {m.parsed.release !== "immediate" && <span className="chip">{m.parsed.release}</span>}
        {m.flags.some((f) => f.kind === "nti") && <span className="chip">ask before switching</span>}
      </div>
      <p className="small" style={{ margin: "8px 0 0" }}>
        <span className="price">{priceText(m)}</span>
        {m.perUnit !== null && <span className="muted"> · {perUnitText(m.perUnit, m.packUnit)}</span>}
        {note && <span className="muted"> · {note}</span>}
      </p>
    </Link>
  );
}
