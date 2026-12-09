import { Link } from "react-router-dom";
import { StripDiagram } from "../components/StripDiagram";
import { useTitle } from "../lib/useTitle";

export default function ReadStrip() {
  useTitle("How to read a strip");
  return (
    <div className="stack">
      <h1>How to read a strip</h1>
      <p className="muted">Everything StripWise needs is printed on the strip or the box. Tap the strip to see both sides.</p>
      <StripDiagram />

      <section className="card">
        <h2>On the front</h2>
        <ul>
          <li><strong>Brand name:</strong> the name the company sells it under. Different brands can hold the same medicine.</li>
          <li><strong>Composition:</strong> usually “Each tablet contains…”. This is what matters: the salt (ingredient) and its strength, like <em>Paracetamol 500 mg</em>. Use this, not the brand.</li>
        </ul>
        <h2>On the back</h2>
        <ul>
          <li><strong>M.R.P.:</strong> the maximum retail price for the whole strip (it may say “per 10 tablets”). Divide by the number of tablets to get the price per tablet.</li>
          <li><strong>Batch, Mfg. and Exp.:</strong> don't use a medicine past its expiry date.</li>
          <li><strong>Manufacturer:</strong> who made it.</li>
        </ul>
        <p className="muted small" style={{ marginBottom: 0 }}>
          Slow-release (SR, ER, XR), gastro-resistant or “DT/MD” tablets are different from ordinary ones. If your strip says so, type it in when you check.
        </p>
      </section>

      <div className="row">
        <Link className="btn" to="/check">Check my strip</Link>
        <Link className="btn secondary" to="/">Search medicines</Link>
      </div>
    </div>
  );
}
