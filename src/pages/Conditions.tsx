// "Find by condition": for people who don't know the name of the medicine. Information only, never a diagnosis.
import { AlertTriangle, ArrowRight, Search as SearchIcon, Stethoscope } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { MedicineKinds } from "../components/MedicineKinds";
import { ScheduleNote } from "../components/ScheduleNote";
import { canonicalSalt, findForm } from "../lib/normalise";
import { CONDITIONS, conditionById, isRestricted, type Condition } from "../lib/conditions";
import { SearchBox } from "../components/SearchBox";
import { useLang, useT } from "../lib/i18n";
import { useTitle } from "../lib/useTitle";
import NotFound from "./NotFound";

function Disclaimer() {
  const t = useT();
  return (
    <div className="callout warn" role="note" data-testid="condition-disclaimer">
      <AlertTriangle size={20} aria-hidden="true" />
      <span>
        <strong>{t("cond.notDiagnosis")}</strong> {t("cond.askFirst")}
      </span>
    </div>
  );
}

function Card({ c }: { c: Condition }) {
  const lang = useLang();
  const t = useT();
  return (
    <li>
      <Link to={`/conditions/${c.id}`} className="card cond-card" data-testid="condition-card" data-id={c.id}>
        <h3>{c.name[lang]}</h3>
        <p className="small muted" style={{ margin: 0 }}>{isRestricted(c) ? t("cond.restricted.card") : c.ingredients.map((i) => i.name[lang]).join(" · ")}</p>
        <ArrowRight size={16} aria-hidden="true" className="cond-go" />
      </Link>
    </li>
  );
}

export function ConditionsIndex() {
  const t = useT();
  useTitle(t("cond.title"));
  const everyday = CONDITIONS.filter((c) => !isRestricted(c));
  const doctor = CONDITIONS.filter((c) => isRestricted(c));
  return (
    <div className="stack" data-testid="conditions-page">
      <h1>{t("cond.title")}</h1>
      <p className="lead muted">{t("cond.lead")}</p>
      <Disclaimer />
      <section>
        <h2>{t("cond.everyday")}</h2>
        <ul className="cond-grid stagger">{everyday.map((c) => <Card key={c.id} c={c} />)}</ul>
      </section>
      <section>
        <h2><Stethoscope size={20} aria-hidden="true" /> {t("cond.restricted.section")}</h2>
        <p className="small muted">{t("cond.restricted.sectionNote")}</p>
        <ul className="cond-grid stagger">{doctor.map((c) => <Card key={c.id} c={c} />)}</ul>
      </section>
      <hr className="rule" />
      <MedicineKinds />
    </div>
  );
}

export function ConditionPage() {
  const { id = "" } = useParams();
  const t = useT();
  const lang = useLang();
  const c = conditionById(id);
  useTitle(c ? c.name[lang] : t("cond.title"));
  if (!c) return <NotFound what="condition" />;
  return (
    <div className="stack" data-testid="condition-page" data-id={c.id}>
      <p className="small"><Link to="/conditions">← {t("cond.title")}</Link></p>
      <h1>{c.name[lang]}</h1>
      <Disclaimer />
      {isRestricted(c) ? (
        <section className="stack" data-testid="restricted-condition" style={{ gap: 12 }}>
          <div className="callout" role="note" data-testid="prescription-only">
            <Stethoscope size={20} aria-hidden="true" />
            <span>
              <strong>{t("cond.restricted.title")}</strong> {t("cond.restricted.text")}
            </span>
          </div>
          <p className="small muted" style={{ margin: 0 }}>{t("cond.restricted.compare")}</p>
          <SearchBox />
        </section>
      ) : (
      <section>
        <h2>{t("cond.commonlyUsed")}</h2>
        <p className="small muted">{t("cond.commonlyUsedNote")}</p>
        <ul className="result-list stagger" data-testid="condition-ingredients">
          {c.ingredients.map((i, n) => (
            <li key={i.query} style={{ "--i": n } as React.CSSProperties}>
              <Link to={`/search?q=${encodeURIComponent(i.query)}`} className="card med cond-ingredient" data-testid="condition-ingredient">
                <h3>{i.name[lang]}</h3>
                <p className="small muted" style={{ margin: 0 }}>{i.note[lang]}</p>
                <ScheduleNote salts={[canonicalSalt(i.query.replace(/\b(gel|cream|nasal drops|drops)\b/gi, "").trim())]} form={findForm(i.name.en)?.form ?? "tablet"} compact />
                <span className="small go"><SearchIcon size={14} aria-hidden="true" /> {t("cond.seePrices")}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      )}
      <section className="callout danger" data-testid="see-doctor">
        <Stethoscope size={20} aria-hidden="true" />
        <span>
          <strong>{t("cond.seeDoctor")}</strong> {c.doctor[lang]}
        </span>
      </section>
      <p className="small muted">{t("cond.reviewNote")}</p>
      <hr className="rule" />
      <MedicineKinds compact />
    </div>
  );
}
