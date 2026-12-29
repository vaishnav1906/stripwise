import { Printer } from "lucide-react";
import { Link } from "react-router-dom";
import { LoadFailed } from "../components/LoadFailed";
import { asOfText, data } from "../lib/data";
import { useT } from "../lib/i18n";
import { describeComposition } from "../lib/normalise";
import { ingredientsFromDescriptor } from "../lib/pharmacistCard";
import { shards } from "../lib/shards";
import { useAsync } from "../lib/useAsync";
import { useMyList } from "../lib/useMyList";
import { useTitle } from "../lib/useTitle";

type Note = { kind: "official"; name: string; code: string } | { kind: "brand"; name: string; maker?: string };
type Row = { id: string; composition: string; form: string; release: string; note: Note };

/** A clean page to show a pharmacist: composition first (how generics are asked for), not brand names. */
export default function Print() {
  const t = useT();
  useTitle(t("list.showPharmacist"));
  const list = useMyList();
  const ids = list.map((i) => i.id).join(",");
  const state = useAsync(async (): Promise<Row[]> => {
    const rows = await Promise.all(
      list.map(async (i): Promise<Row | null> => {
        const m = data.byId.get(i.id);
        if (m) {
          return { id: m.id, composition: describeComposition(m.parsed), form: m.parsed.form, release: m.parsed.release, note: { kind: "official", name: m.name, code: String(m.drugCode) } };
        }
        if (!i.shard) return null;
        const found = await shards.product(i.id, i.shard).catch(() => null);
        if (!found) return null;
        return {
          id: i.id,
          composition: ingredientsFromDescriptor(found.group.descriptor).join(" + "),
          form: found.group.form,
          release: found.group.release,
          note: { kind: "brand", name: found.product.name, maker: found.product.manufacturer || undefined },
        };
      }),
    );
    return rows.filter((r): r is Row => r !== null);
  }, [ids]);
  const rows = state.data ?? [];
  // a sheet for a pharmacist must never leave a medicine out without saying so, also while it is being asked for again
  const missing = state.data ? list.length - rows.length : 0;
  const noteText = (n: Note) =>
    n.kind === "official"
      ? t("print.officialName", { name: n.name, code: n.code })
      : n.maker
        ? t("print.brandNowMaker", { name: n.name, maker: n.maker })
        : t("print.brandNow", { name: n.name });

  return (
    <div className="stack">
      <div className="row between no-print">
        <h1 style={{ margin: 0 }}>{t("list.showPharmacist")}</h1>
        <div className="row">
          <Link className="btn secondary" to="/list">← {t("print.myList")}</Link>
          <button className="btn" type="button" onClick={() => window.print()}><Printer size={18} aria-hidden="true" /> {t("print.print")}</button>
        </div>
      </div>

      <section className="card" data-testid="pharmacist-sheet">
        <h2>{t("print.heading")}</h2>
        {missing > 0 && <LoadFailed text={t("load.someMissing", { n: missing })} onRetry={state.retry} testId="print-missing" />}
        {state.loading && rows.length === 0 ? (
          <p className="muted" role="status">{t("common.loading")}</p>
        ) : rows.length === 0 && missing === 0 ? (
          <p className="muted">{t("print.empty")}</p>
        ) : (
          <ol>
            {rows.map((r) => (
              <li key={r.id} style={{ marginBottom: 10 }}>
                <strong>{r.composition}</strong> {r.form}
                {r.release !== "immediate" && `, ${t("print.release", { release: r.release })}`}
                <br />
                <span className="small muted">{noteText(r.note)}</span>
              </li>
            ))}
          </ol>
        )}
        <p className="small muted" style={{ marginBottom: 0 }}>
          {t("print.footer", { date: asOfText(t.lang) })}
        </p>
      </section>
    </div>
  );
}
