import { useT } from "../lib/i18n";
import { ScanLine } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { AskAI } from "../components/AskAI";
import { HeldSearchNote } from "../components/HeldNote";
import { LiveLookup } from "../components/LiveLookup";
import { buildNotFoundPrompt, notFoundSearches } from "../lib/prompts";
import { cannotSearch, productQuery, splitFormWord } from "../lib/searchIntent";
import { useTitle } from "../lib/useTitle";
import { liveLookupEnabled } from "../lib/lookupClient";
import { useAsync } from "../lib/useAsync";

/** The "this isn't in our list" page: three ways forward, none of them a dead end. */
export default function Lookup() {
  const [params] = useSearchParams();
  const q = (params.get("q") ?? "").trim().replace(/\s+/g, " ");
  const navigate = useNavigate();
  const [text, setText] = useState(q);
  const tr = useT();
  useTitle(q ? tr("lookup.notListed", { q }) : tr("lookup.title"));
  const live = useAsync(() => liveLookupEnabled(), []);
  const pq = productQuery(q);
  const name = pq.kind === "none" ? q : pq.text;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (t) navigate(`/search?q=${encodeURIComponent(t)}`);
  };

  if (!q) {
    return (
      <div className="stack">
        <h1>{tr("lookup.title")}</h1>
        <p className="muted">{tr("lookup.intro")}</p>
        <form className="search" onSubmit={submit}>
          <label className="sr-only" htmlFor="brand">{tr("lookup.brandName")}</label>
          <input id="brand" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={tr("lookup.placeholder")} autoComplete="off" />
          <button className="btn" type="submit">{tr("lookup.submit")}</button>
        </form>
      </div>
    );
  }

  // an old link with a name in Hindi or Marathi letters: it was never looked up, so "isn't in our list" would be false
  if (cannotSearch(q)) return <Navigate to={`/search?q=${encodeURIComponent(q)}`} replace />;

  return (
    <div className="stack">
      <header>
        <h1 data-testid="not-listed">{tr("lookup.notListed", { q })}</h1>
        <p className="muted">
          {tr("lookup.notListedText")}
        </p>
      </header>

      <HeldSearchNote q={splitFormWord(name)?.name ?? name} />

      <section className="card">
        <h2 className="row" style={{ gap: 8 }}><ScanLine size={22} aria-hidden="true" /> {tr("lookup.useStrip")}</h2>
        <p className="muted">{tr("lookup.useStripText")}</p>
        <div className="row"><Link className="btn" to="/photo">{tr("lookup.takePhoto")}</Link><Link className="btn secondary" to="/check" data-testid="use-strip">{tr("lookup.typeIt")}</Link></div>
      </section>

      <AskAI title={tr("lookup.checkYourself")} prompt={buildNotFoundPrompt(q)} searches={notFoundSearches(q)} />

      {live.data === true && <LiveLookup query={q} />}
    </div>
  );
}
