import { Printer } from "lucide-react";
import { Link } from "react-router-dom";
import { asOfText, data } from "../lib/data";
import { describeComposition } from "../lib/normalise";
import { ingredientsFromDescriptor } from "../lib/pharmacistCard";
import { shards } from "../lib/shards";
import { useAsync } from "../lib/useAsync";
import { useMyList } from "../lib/useMyList";
import { useTitle } from "../lib/useTitle";

type Row = { id: string; composition: string; form: string; release: string; note: string };

/** A clean page to show a pharmacist: composition first (how generics are asked for), not brand names. */
export default function Print() {
  useTitle("Show my pharmacist");
  const list = useMyList();
  const ids = list.map((i) => i.id).join(",");
  const state = useAsync(async (): Promise<Row[]> => {
    const rows = await Promise.all(
      list.map(async (i): Promise<Row | null> => {
        const m = data.byId.get(i.id);
        if (m) {
          return { id: m.id, composition: describeComposition(m.parsed), form: m.parsed.form, release: m.parsed.release, note: `Official generic name: ${m.name} · Jan Aushadhi code ${m.drugCode}` };
        }
        if (!i.shard) return null;
        const found = await shards.product(i.id, i.shard).catch(() => null);
        if (!found) return null;
        return {
          id: i.id,
          composition: ingredientsFromDescriptor(found.group.descriptor).join(" + "),
          form: found.group.form,
          release: found.group.release,
          note: `Brand now taken: ${found.product.name}${found.product.manufacturer ? ` (${found.product.manufacturer})` : ""}`,
        };
      }),
    );
    return rows.filter((r): r is Row => r !== null);
  }, [ids]);
  const rows = state.data ?? [];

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
        <h2>I'd like to ask about these medicines, by composition</h2>
        {state.loading && rows.length === 0 ? (
          <p className="muted" role="status">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="muted">Your list is empty. Add medicines first.</p>
        ) : (
          <ol>
            {rows.map((r) => (
              <li key={r.id} style={{ marginBottom: 10 }}>
                <strong>{r.composition}</strong> {r.form}
                {r.release !== "immediate" && `, ${r.release} release`}
                <br />
                <span className="small muted">{r.note}</span>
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
