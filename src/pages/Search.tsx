import { useMemo } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { MedicineCard } from "../components/MedicineCard";
import { SearchBox } from "../components/SearchBox";
import { data } from "../lib/data";
import { useTitle } from "../lib/useTitle";

export default function Search() {
  const [params] = useSearchParams();
  const q = (params.get("q") ?? "").trim();
  useTitle(q ? `Search: ${q}` : "Search");
  const results = useMemo(() => (q.length >= 2 ? data.search.search(q) : []), [q]);

  // nothing found: that is exactly when the "not in our list yet" help is needed
  if (q.length >= 2 && results.length === 0) return <Navigate to={`/lookup?q=${encodeURIComponent(q)}`} replace />;

  return (
    <div className="stack">
      <h1>Search</h1>
      <SearchBox initial={q} />
      {q.length < 2 ? (
        <p className="muted">Type at least two letters, like “paracetamol” or “metformin 500”.</p>
      ) : (
        <>
          <p role="status" aria-live="polite" data-testid="result-count">
            {results.length} result{results.length === 1 ? "" : "s"} for “{q}”
            {results.length >= 40 && " (showing the first 40: add a strength to narrow it down)"}
          </p>
          <ul className="result-list">
            {results.map((m) => (
              <li key={m.id}>
                <MedicineCard m={m} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
