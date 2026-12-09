import { Check, ListPlus } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { FormBadge } from "../components/FormBadge";
import { TierView } from "../components/TierView";
import { addToList } from "../lib/myList";
import { shards } from "../lib/shards";
import { useAsync } from "../lib/useAsync";
import { useMyList } from "../lib/useMyList";
import { useTitle } from "../lib/useTitle";
import NotFound from "./NotFound";

/** One brand (or chain product) and everything with exactly the same composition, in three tiers. */
export default function ProductPage() {
  const { shard = "", id = "" } = useParams();
  const state = useAsync(() => shards.product(id, shard), [id, shard]);
  const found = state.data;
  useTitle(found ? found.product.name : state.loading ? "Loading…" : "Medicine not found");
  const list = useMyList();

  if (state.loading && !found) return <p className="muted" role="status" data-testid="loading">Loading…</p>;
  if (state.error) {
    return (
      <div className="callout warn" role="alert">
        <span>Couldn't load this medicine{navigator.onLine ? "" : " (you seem to be offline)"}. Please try again.</span>
      </div>
    );
  }
  if (!found) return <NotFound what="medicine" />;

  const { product, group } = found;
  const inList = list.some((i) => i.id === product.id);

  return (
    <div className="stack" data-testid="product-page">
      <p className="small"><Link to="/">← Search</Link></p>
      <header>
        <h1 style={{ marginBottom: 6 }}>{product.name}</h1>
        <div className="row">
          <FormBadge form={group.form} release={group.release} />
          {product.manufacturer && <span className="chip">{product.manufacturer}</span>}
          {product.source === "chain" && <span className="chip brand">{product.chain} generic</span>}
        </div>
      </header>

      <div className="row">
        {inList ? (
          <>
            <span className="chip brand"><Check size={14} aria-hidden="true" /> In My medicines</span>
            <Link className="btn secondary small" to="/list">View my list</Link>
          </>
        ) : (
          <button className="btn secondary" type="button" onClick={() => addToList(product.id, shard)} data-testid="add-to-list">
            <ListPlus size={18} aria-hidden="true" /> Add to My medicines
          </button>
        )}
      </div>

      <TierView group={group} referenceId={product.id} />
    </div>
  );
}
