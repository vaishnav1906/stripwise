import { Link } from "react-router-dom";
import { useT } from "../lib/i18n";
import { formName, groupName, perUnitLabel, priceText } from "../lib/localText";
import type { Medicine } from "../lib/types";

export function MedicineCard({ m, note }: { m: Medicine; note?: string }) {
  const t = useT();
  return (
    <Link to={`/m/${m.id}`} className="card med" data-testid="medicine-card">
      <h3>{m.name}</h3>
      <div className="row small">
        <span className="chip">{groupName(t.lang, m.group)}</span>
        <span className="chip">{formName(t.lang, m.parsed.form)}</span>
        {m.parsed.release !== "immediate" && <span className="chip">{t(`release.${m.parsed.release}`)}</span>}
        {m.flags.some((f) => f.kind === "nti") && <span className="chip">{t("card.askFirst")}</span>}
      </div>
      <p className="small" style={{ margin: "8px 0 0" }}>
        <span className="price">{priceText(t.lang, m)}</span>
        {m.perUnit !== null && <span className="muted"> · {perUnitLabel(t.lang, m.perUnit, m.packUnit)}</span>}
        {note && <span className="muted"> · {note}</span>}
      </p>
    </Link>
  );
}
