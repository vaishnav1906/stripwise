import { ArrowRight, Camera, HeartPulse, MapPin, ScanLine } from "lucide-react";
import { Link } from "react-router-dom";
import { CountUp } from "../components/CountUp";
import { MedicineKinds } from "../components/MedicineKinds";
import { SearchBox } from "../components/SearchBox";
import { data } from "../lib/data";
import { useT } from "../lib/i18n";
import { shards } from "../lib/shards";
import { useAsync } from "../lib/useAsync";
import { useTitle } from "../lib/useTitle";

const TRIES = ["Dolo 650", "Telma 40", "Pan 40", "Thyronorm 50", "metformin"];

export default function Home() {
  useTitle("");
  const t = useT();
  const manifest = useAsync(() => shards.manifest().catch(() => null), []);
  const n = (v: number | undefined) => (v ? v.toLocaleString("en-IN") : "—");

  return (
    <div>
      <section className="hero">
        <h1>
          <span className="line">{t("home.title1")}</span>
          <span className="line">
            <em>{t("home.title2")}</em>
          </span>
        </h1>
        <p className="lead">{t("home.lead")}</p>
        <SearchBox />
        <div className="tries" data-testid="popular">
          <span>{t("home.try")}</span>
          {TRIES.map((q) => (
            <Link key={q} to={`/search?q=${encodeURIComponent(q)}`}>
              {q}
            </Link>
          ))}
        </div>
      </section>

      <section className="facts" aria-label="StripWise in numbers">
        <div>
          {manifest.data ? <CountUp className="figure" value={manifest.data.counts.skus} /> : <span className="figure">{n(undefined)}</span>}
          <span className="small">{t("home.fact.products")}</span>
        </div>
        <div>
          {manifest.data?.counts.kendras ? <CountUp className="figure" value={manifest.data.counts.kendras} /> : <span className="figure">{n(undefined)}</span>}
          <span className="small">{t("home.fact.kendras")}</span>
        </div>
        <div>
          <CountUp className="figure" value={data.meta.count} />
          <span className="small">{t("home.fact.generics")}</span>
        </div>
      </section>

      <section className="ways reveal" aria-label="Ways to use StripWise">
        <Link to="/photo" data-testid="home-photo">
          <span className="n">01</span>
          <h3><Camera size={20} aria-hidden="true" /> {t("home.way1.title")}</h3>
          <p>{t("home.way1.text")}</p>
          <span className="go">{t("home.go")} <ArrowRight size={15} aria-hidden="true" /></span>
        </Link>
        <Link to="/check">
          <span className="n">02</span>
          <h3><ScanLine size={20} aria-hidden="true" /> {t("home.way2.title")}</h3>
          <p>{t("home.way2.text")}</p>
          <span className="go">{t("home.go")} <ArrowRight size={15} aria-hidden="true" /></span>
        </Link>
        <Link to="/stores">
          <span className="n">03</span>
          <h3><MapPin size={20} aria-hidden="true" /> {t("home.way3.title")}</h3>
          <p>{t("home.way3.text")}</p>
          <span className="go">{t("home.go")} <ArrowRight size={15} aria-hidden="true" /></span>
        </Link>
        <Link to="/conditions" data-testid="home-conditions">
          <span className="n">04</span>
          <h3><HeartPulse size={20} aria-hidden="true" /> {t("home.way4.title")}</h3>
          <p>{t("home.way4.text")}</p>
          <span className="go">{t("home.go")} <ArrowRight size={15} aria-hidden="true" /></span>
        </Link>
      </section>

      <hr className="rule" />

      <section className="match-spec reveal">
        <div>
          <p className="eyebrow">{t("home.match.eyebrow")}</p>
          <h2 style={{ fontSize: "clamp(1.8rem, 4vw, 2.6rem)" }}>{t("home.match.title")}</h2>
          <p className="muted" style={{ maxWidth: "48ch" }}>{t("home.match.text")}</p>
        </div>
        <figure className="spec-strip" style={{ margin: 0 }} aria-label="Example composition">
          <p className="eyebrow" style={{ margin: 0 }}>{t("home.spec.on")}</p>
          <p className="spec-line">
            Each tablet contains <mark>Paracetamol</mark> IP <mark>650 mg</mark>
          </p>
          <ul className="spec-list">
            <li><b>{t("home.spec.ingredient")}</b><span>Paracetamol</span></li>
            <li><b>{t("home.spec.strength")}</b><span>650 mg</span></li>
            <li><b>{t("home.spec.form")}</b><span>Tablet</span></li>
            <li><b>{t("home.spec.release")}</b><span>Ordinary</span></li>
          </ul>
        </figure>
      </section>

      <hr className="rule" />

      <MedicineKinds />

      <hr className="rule" />

      <section className="match-spec top reveal">
        <h2 style={{ fontSize: "clamp(1.6rem, 3.4vw, 2.2rem)" }}>{t("home.how")}</h2>
        <div>
          <ol className="steps">
            <li><span>{t("home.step1")}</span></li>
            <li><span>{t("home.step2")}</span></li>
            <li><span>{t("home.step3")}</span></li>
          </ol>
          <p style={{ marginTop: 18 }}>
            <Link to="/strip">{t("home.readStrip")} →</Link>
          </p>
        </div>
      </section>
    </div>
  );
}
