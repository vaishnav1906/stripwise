import { ScanLine } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AskAI } from "../components/AskAI";
import { LiveLookup } from "../components/LiveLookup";
import { buildNotFoundPrompt, notFoundSearches } from "../lib/prompts";
import { useTitle } from "../lib/useTitle";
import { liveLookupEnabled } from "../lib/lookupClient";
import { useAsync } from "../lib/useAsync";

/** The "this isn't in our list" page: three ways forward, none of them a dead end. */
export default function Lookup() {
  const [params] = useSearchParams();
  const q = (params.get("q") ?? "").trim().replace(/\s+/g, " ");
  const navigate = useNavigate();
  const [text, setText] = useState(q);
  useTitle(q ? `“${q}” isn't in our list yet` : "Look up a brand");
  const live = useAsync(() => liveLookupEnabled(), []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (t) navigate(`/search?q=${encodeURIComponent(t)}`);
  };

  if (!q) {
    return (
      <div className="stack">
        <h1>Look up a brand name</h1>
        <p className="muted">Our list has official generic names. Type a brand (like “Pan 40”) and we'll try to find its composition.</p>
        <form className="search" onSubmit={submit}>
          <label className="sr-only" htmlFor="brand">Brand name</label>
          <input id="brand" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Pan 40" autoComplete="off" />
          <button className="btn" type="submit">Look up</button>
        </form>
      </div>
    );
  }

  return (
    <div className="stack">
      <header>
        <h1 data-testid="not-listed">“{q}” isn't in our list yet</h1>
        <p className="muted">
          We couldn't find it among the official Jan Aushadhi generics or the 170,000+ brands in our catalogue. Check the spelling,
          or try one of these ways to keep going.
        </p>
      </header>

      <section className="card">
        <h2 className="row" style={{ gap: 8 }}><ScanLine size={22} aria-hidden="true" /> 1. Use your strip</h2>
        <p className="muted">The composition and price are printed on it. Type them in and we'll find the official generic.</p>
        <div className="row"><Link className="btn" to="/photo">Take a photo of it</Link><Link className="btn secondary" to="/check" data-testid="use-strip">Type it in</Link></div>
      </section>

      <AskAI title="2. Check it yourself" prompt={buildNotFoundPrompt(q)} searches={notFoundSearches(q)} />

      {live.data === true && <LiveLookup query={q} />}
    </div>
  );
}
