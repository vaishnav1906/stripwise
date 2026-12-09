import { Link } from "react-router-dom";
import { useTitle } from "../lib/useTitle";

export default function NotFound({ what = "page" }: { what?: string }) {
  useTitle("Not found");
  return (
    <div className="stack" data-testid="not-found-page">
      <h1>That {what} doesn't exist</h1>
      <p className="muted">The link may be old or mistyped.</p>
      <div className="row">
        <Link className="btn" to="/">Search medicines</Link>
        <Link className="btn secondary" to="/check">Check my strip</Link>
      </div>
    </div>
  );
}
