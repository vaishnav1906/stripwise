import { Printer } from "lucide-react";
import { Link } from "react-router-dom";
import { asOfText, data } from "../lib/data";
import { describeComposition } from "../lib/normalise";
import { useMyList } from "../lib/useMyList";
import { useTitle } from "../lib/useTitle";

/** A clean page to show a pharmacist: composition first (how generics are asked for), not brand names. */
export default function Print() {
  useTitle("Show my pharmacist");
  const list = useMyList();
  const rows = list.map((i) => data.byId.get(i.id)).filter((m) => m !== undefined);

  return (
    <div className="stack">
      <div className="row between no-print">
        <h1 style={{ margin: 0 }}>Show my pharmacist</h1>
        <div className="row">
          <Link className="btn secondary" to="/list">← My list</Link>
          <button className="btn" type="button" onClick={() => window.print()}><Printer size={18} aria-hidden="true" /> Print</button>
        </div>
      </div>

      <section className="card" data-testid="pharmacist-sheet">
        <h2>I'd like to ask about these generic medicines</h2>
        {rows.length === 0 ? (
          <p className="muted">Your list is empty. Add medicines first.</p>
        ) : (
          <ol>
            {rows.map((m) => (
              <li key={m.id} style={{ marginBottom: 10 }}>
                <strong>{describeComposition(m.parsed)}</strong> {m.parsed.form}
                {m.parsed.release !== "immediate" && `, ${m.parsed.release} release`}
                <br />
                <span className="small muted">Official generic name: {m.name} · Jan Aushadhi code {m.drugCode}</span>
              </li>
            ))}
          </ol>
        )}
        <p className="small muted" style={{ marginBottom: 0 }}>
          Printed from StripWise, with the Jan Aushadhi list as of {asOfText()}. Information only: please confirm each medicine with the
          pharmacist or your doctor before any change.
        </p>
      </section>
    </div>
  );
}
