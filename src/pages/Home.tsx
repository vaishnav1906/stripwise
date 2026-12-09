import { Camera, FileSearch, Radar, ScanLine } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { SearchBox } from "../components/SearchBox";
import { asOfText, data } from "../lib/data";
import { useTitle } from "../lib/useTitle";

const POPULAR = ["paracetamol", "metformin", "amlodipine", "pantoprazole", "atorvastatin", "cetirizine", "vitamin d3", "amoxicillin", "oral rehydration"];

export default function Home() {
  useTitle("");
  // only suggest searches that actually find something
  const popular = useMemo(() => POPULAR.filter((q) => data.search.search(q, 1).length > 0), []);

  return (
    <div className="stack">
      <section className="hero">
        <h1>Same medicine. Smaller price.</h1>
        <p className="lead">Search the official Jan Aushadhi generics, or compare the price on your own strip.</p>
        <div style={{ maxWidth: 640, marginInline: "auto" }}>
          <SearchBox />
        </div>
        {popular.length > 0 && (
          <div className="row" style={{ justifyContent: "center", marginTop: 14 }} data-testid="popular">
            <span className="muted small">Try:</span>
            {popular.map((q) => (
              <Link key={q} className="chip" to={`/search?q=${encodeURIComponent(q)}`}>
                {q}
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="grid two" aria-label="Ways to use StripWise">
        <Link className="card med" to="/photo" data-testid="home-photo">
          <h2 className="row" style={{ gap: 8 }}><Camera size={22} aria-hidden="true" /> Take a photo of the strip</h2>
          <p className="muted" style={{ marginBottom: 0 }}>No typing needed. Point your camera at the strip and we read the composition and price for you, on your phone.</p>
        </Link>
        <Link className="card med" to="/check">
          <h2 className="row" style={{ gap: 8 }}><ScanLine size={22} aria-hidden="true" /> Check my strip</h2>
          <p className="muted" style={{ marginBottom: 0 }}>Type the composition and price printed on your strip. We find the official generic with the same composition and show what you could save.</p>
        </Link>
        <Link className="card med" to="/lookup">
          <h2 className="row" style={{ gap: 8 }}><Radar size={22} aria-hidden="true" /> Only know the brand?</h2>
          <p className="muted" style={{ marginBottom: 0 }}>Type a brand like “Pan 40”. If it isn't in our list, we can look it up live (beta) or help you check it yourself.</p>
        </Link>
        <Link className="card med" to="/strip">
          <h2 className="row" style={{ gap: 8 }}><FileSearch size={22} aria-hidden="true" /> How to read a strip</h2>
          <p className="muted" style={{ marginBottom: 0 }}>Where the composition, price, batch and expiry are, front and back.</p>
        </Link>
      </section>

      <section className="card">
        <h2>How it works</h2>
        <ol className="steps">
          <li><span><strong>Find the composition.</strong> It's printed on every strip: the salt and its strength, like “Pantoprazole 40 mg”.</span></li>
          <li><span><strong>We match it exactly.</strong> Same ingredient, strength, form and release type. Anything less is never called equivalent.</span></li>
          <li><span><strong>Compare per tablet.</strong> So different pack sizes are fair. Then ask your pharmacist or doctor before switching.</span></li>
        </ol>
      </section>

      <p className="muted small" style={{ textAlign: "center" }}>
        {data.meta.count.toLocaleString("en-IN")} official Jan Aushadhi medicines in {data.groups.length} groups · prices as of {asOfText()} ·{" "}
        <Link to="/coverage">what's covered</Link>
      </p>
    </div>
  );
}
