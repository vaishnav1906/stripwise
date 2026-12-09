import { useMemo } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { FormBadge } from "../components/FormBadge";
import { MedicineCard } from "../components/MedicineCard";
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
  // each answer carries the query it was for: right after the query changes, the previous answer is still in state
  const brands = useAsync(() => (q.length >= 2 ? shards.searchNames(q, 40) : Promise.resolve([])).then((hits) => ({ q, hits })), [q]);
  const current = brands.data?.q === q && !brands.loading;
  const brandHits = brands.data?.q === q ? brands.data.hits : [];

  // nothing at all in either list, for THIS query, and the brand search didn't fail: that is when the
  // "not in our list yet" help is needed
  if (q.length >= 2 && current && !brands.error && generics.length === 0 && brandHits.length === 0) {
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
          <p role="status" aria-live="polite" data-testid="result-count">
            {!current ? "Searching…" : `${brandHits.length + generics.length} result${brandHits.length + generics.length === 1 ? "" : "s"} for “${q}”`}
          </p>
          {brandHits.length > 0 && (
            <section data-testid="brand-results">
              <h2>Brands</h2>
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
