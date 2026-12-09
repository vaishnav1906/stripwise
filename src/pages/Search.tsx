import { useMemo } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { FormBadge } from "../components/FormBadge";
import { HeartPulse } from "lucide-react";
import { MedicineCard } from "../components/MedicineCard";
import { conditionsFor, isRestricted } from "../lib/conditions";
import { useLang, useT } from "../lib/i18n";
import { SearchBox } from "../components/SearchBox";
import { data } from "../lib/data";
import { shards } from "../lib/shards";
import { useAsync } from "../lib/useAsync";
import { useTitle } from "../lib/useTitle";

export default function Search() {
  const [params] = useSearchParams();
  const q = (params.get("q") ?? "").trim();
  useTitle(q ? `Search: ${q}` : "Search");
  const generics = useMemo(() => (q.length >= 2 ? data.search.search(q) : []), [q]);
  // "kabz", "acidity", "bp": a condition, not a medicine name
  const conditions = useMemo(() => conditionsFor(q), [q]);
  const t = useT();
  const lang = useLang();
  // each answer carries the query it was for: right after the query changes, the previous answer is still in state
  const brands = useAsync(async () => {
    if (q.length < 2) return { q, hits: [], close: false };
    const hits = await shards.searchNames(q, 40);
    // "Amlokind AT", "Montair LC": no product by exactly that name, but the brand exists. Offer the brand's other
    // products as similar names rather than saying it isn't in our list.
    const first = q.split(/\s+/)[0].replace(/[^a-z0-9]/gi, "");
    if (hits.length === 0 && generics.length === 0 && /\s/.test(q) && first.length >= 3) {
      const close = await shards.searchNames(first, 40);
      return { q, hits: close, close: close.length > 0 };
    }
    return { q, hits, close: false };
  }, [q]);
  const current = brands.data?.q === q && !brands.loading;
  const brandHits = brands.data?.q === q ? brands.data.hits : [];
  const closeOnly = brands.data?.q === q && brands.data.close;

  // nothing at all in either list, for THIS query, and the brand search didn't fail: that is when the
  // "not in our list yet" help is needed
  if (q.length >= 2 && current && !brands.error && generics.length === 0 && brandHits.length === 0 && conditions.length === 0) {
    return <Navigate to={`/lookup?q=${encodeURIComponent(q)}`} replace />;
  }

  return (
    <div className="stack">
      <h1>Search</h1>
      <SearchBox key={q} initial={q} />
      {q.length < 2 ? (
        <p className="muted">Type at least two letters: a brand like “Dolo 650” or a generic like “paracetamol”.</p>
      ) : (
        <>
          {conditions.length > 0 && (
            <section className="stack" data-testid="condition-results" style={{ gap: 8 }}>
              {conditions.map((c) => (
                <Link key={c.id} to={`/conditions/${c.id}`} className="card cond-hit" data-testid="condition-hit">
                  <HeartPulse size={20} aria-hidden="true" />
                  <span>
                    <strong>{t("cond.searchHit", { name: c.name[lang] })}</strong>
                    {!isRestricted(c) && <span className="small muted" style={{ display: "block" }}>{c.ingredients.map((i) => i.name[lang]).join(" · ")}</span>}
                  </span>
                </Link>
              ))}
            </section>
          )}
          <p role="status" aria-live="polite" data-testid="result-count">
            {!current
              ? "Searching…"
              : closeOnly
                ? `No exact match for “${q}”. Similar names:`
                : `${brandHits.length + generics.length} result${brandHits.length + generics.length === 1 ? "" : "s"} for “${q}”`}
          </p>
          {brandHits.length > 0 && (
            <section data-testid={closeOnly ? "close-results" : "brand-results"}>
              <h2>{closeOnly ? "Similar names" : "Brands"}</h2>
              <ul className="result-list stagger">
                {brandHits.map((h, i) => (
                  <li key={h.id} style={{ "--i": i } as React.CSSProperties}>
                    <Link to={`/p/${h.shard}/${h.id}`} className="card med" data-testid="brand-card">
                      <h3>{h.name}</h3>
                      <p className="small" style={{ margin: 0 }}>
                        <FormBadge form={h.form} release={h.release} /> <span className="muted">{h.pack}</span>
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
              {brandHits.length >= 40 && <p className="small muted">Showing the first 40 brands: add a strength to narrow it down.</p>}
            </section>
          )}
          {generics.length > 0 && (
            <section data-testid="generic-results">
              <h2>Jan Aushadhi generics</h2>
              <ul className="result-list stagger">
                {generics.map((m, i) => (
                  <li key={m.id} style={{ "--i": i } as React.CSSProperties}>
                    <MedicineCard m={m} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
