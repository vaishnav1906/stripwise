import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { FormBadge } from "../components/FormBadge";
import { AlertTriangle, HeartPulse, WifiOff } from "lucide-react";
import { HeldNote } from "../components/HeldNote";
import { MedicineCard } from "../components/MedicineCard";
import { conditionsFor, isRestricted } from "../lib/conditions";
import { useLang, useT } from "../lib/i18n";
import { SearchBox } from "../components/SearchBox";
import { data } from "../lib/data";
import { cannotSearch, findBrands, isOneWord, mergePacks, NEXT_AFTER, nextLetterName, otherScript, productQuery, sortBrands, splitFormWord, startsOrder, type WithPacks } from "../lib/searchIntent";
import { BrandComposition, GenericBrandPeek } from "../components/SearchCards";
import { byMedicine, type Lookalikes } from "../lib/lookalikes";
import { shards, type NameHit } from "../lib/shards";
import { useAsync } from "../lib/useAsync";
import { useTitle } from "../lib/useTitle";
import { packText } from "../lib/localText";

/** A lookup that hasn't answered in this long is treated as failed (offline, or a very poor connection). Long enough for
 *  one stalled request to be given up and asked for again (see getJson.ts). */
const LOOKUP_TIMEOUT_MS = 10_000;
/** Looking for names one letter away is a help, not the answer: it gets a short time budget. */
const NEAR_BUDGET_MS = 4_000;
const withTimeout = <T,>(p: Promise<T>): Promise<T> =>
  Promise.race([p, new Promise<T>((_, reject) => setTimeout(() => reject(new Error("timeout")), LOOKUP_TIMEOUT_MS))]);

/** exact: names with every word typed; near: names a slip away ("Did you mean"); starts: names that only start with the
 *  word typed ("Dolokind" for "dolo"), which are not suggestions of a misspelling */
type BrandHit = WithPacks<NameHit>;
type BrandAnswer = { q: string; exact: BrandHit[]; near: BrandHit[]; starts: BrandHit[]; /** more names start this way than are listed */ more: boolean; /** one of them is a letter longer than the word typed (see nextLetterName) */ next: boolean; /** products on hold with this name */ held: string[]; /** near, by medicine; null when that isn't known */ medicines: Lookalikes<BrandHit>[] | null };
/** Names that only start with the word typed: the first ten, then "Show all" */
const STARTS_SHOWN = 10;
/** ... and only three when they stand between the products named exactly what was typed */
const STARTS_BETWEEN = 3;

function BrandList({ hits, testid, under }: { hits: BrandHit[]; testid: string; /** below a medicine's own heading */ under?: boolean }) {
  const t = useT();
  const Name = under ? "h4" : "h3";
  return (
    <ul className="result-list stagger" data-testid={testid}>
      {hits.map((h, i) => (
        <li key={h.id} style={{ "--i": i } as React.CSSProperties}>
          <Link to={`/p/${h.shard}/${h.id}`} className="card med" data-testid="brand-card">
            <Name>{h.name}</Name>
            <p className="small" style={{ margin: 0 }}>
              <FormBadge form={h.form} release={h.release} /> <span className="muted">{packText(t.lang, h.pack)}</span>
              {h.otherPacks.length > 0 && <span className="muted" data-testid="other-packs"> · {t("search.alsoPacks", { packs: h.otherPacks.map((p) => packText(t.lang, p)).join(", ") })}</span>}
            </p>
            <BrandComposition id={h.id} shard={h.shard} />
            {h.sharedBy !== undefined && (
              <p className="small warn-text" style={{ margin: "4px 0 0" }} data-testid="shared-name">
                {h.sharedBy && <strong>{h.sharedBy}. </strong>}{t("search.sharedName")}
              </p>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function Search() {
  const [params] = useSearchParams();
  const q = (params.get("q") ?? "").trim();
  const t = useT();
  const lang = useLang();
  useTitle(q ? `${t("search.title")}: ${q}` : t("search.title"));
  const [attempt, setAttempt] = useState(0);
  // what the query can match: nothing (Devanagari only, numbers only, a condition word), an abbreviation's
  // ingredient, or a name. A query never matches medicines by strength alone.
  const pq = useMemo(() => productQuery(q), [q]);
  const generics = useMemo(() => (q.length >= 2 && pq.kind !== "none" ? data.search.search(pq.text) : []), [q, pq]);
  // a generic named by the very word typed ("paracetamol") answers the search; one found only by a loose match
  // ("supimocin" -> mupirocin) does not, so brand names one slip away are still offered
  const genericNamed = useMemo(() => {
    const typed = pq.kind === "name" ? (pq.text.split(/\s+/)[0] ?? "").toLowerCase() : "";
    return typed !== "" && generics.some((g) => g.name.toLowerCase().split(/[^a-z0-9]+/).includes(typed));
  }, [pq, generics]);
  // "kabz", "acidity", "bp": a condition, not a medicine name
  const conditions = useMemo(() => conditionsFor(q), [q]);
  // each answer carries the query it was for: right after the query changes, the previous answer is still in state
  const brands = useAsync(async (): Promise<BrandAnswer> => {
    if (q.length < 2 || pq.kind !== "name") return { q, exact: [], near: [], starts: [], more: false, next: false, held: [], medicines: null };
    // only names where every word typed is a whole word of the name are answers; the rest start the same way. A form typed
    // with a brand ("calpol syrup") selects the brand's products in that form (see findBrands)
    // one word: every name it starts is looked at, not the first 40 in the alphabet ("dol" never reached Dolo)
    const oneWord = isOneWord(pq.text);
    const found = await withTimeout(findBrands(pq.text, shards.searchNames, oneWord ? 5000 : undefined));
    const exact = found.exact.slice(0, 40);
    let similar = oneWord ? startsOrder(found.rest, undefined, pq.text) : found.rest;
    const more = found.rest.length > similar.length;
    let near: NameHit[] = [];
    let held: string[] = [];
    if (exact.length === 0) {
      // "Amlokind AT", "Montair LC": no product by exactly that name, but the brand exists
      const first = pq.text.split(/\s+/)[0].replace(/[^a-z0-9]/gi, "");
      if (similar.length === 0 && /\s/.test(pq.text) && first.length >= 3) similar = sortBrands(await withTimeout(shards.searchNames(first, 40)));
      // a slip ("Relide", "Mnoz", "lOmark"): names a slip away come first. Not needed when a generic named by the word
      // typed already answers ("paracetamol"); given a short time budget, after which the answers found so far are shown.
      // a product on hold is what was meant: names that only look like it are never offered for it (without this,
      // "Lupisulide Cold", a painkiller, was answered with "Did you mean Lupisulin", an insulin)
      held = await shards.heldNames(splitFormWord(pq.text)?.name ?? pq.text);
      near = genericNamed || held.length > 0 ? [] : await Promise.race([shards.nearNames(pq.text, 10), new Promise<NameHit[]>((r) => setTimeout(() => r([]), NEAR_BUDGET_MS))]).catch(() => []);
      similar = similar.filter((h) => !near.some((n) => n.id === h.id));
    }
    // merged before anything is counted, so "8 results" and "(32)" are the cards shown
    const [e, n, s] = await Promise.all([exact, near, similar].map((list) => mergePacks(list, shards.product)));
    return { q, exact: e, near: n, starts: s, more, next: oneWord && nextLetterName(pq.text, found.rest) !== null, held, medicines: await byMedicine(n, shards.product) };
  }, [q, pq, attempt, genericNamed]);
  const current = brands.data?.q === q && !brands.loading;
  const exact = brands.data?.q === q ? brands.data.exact : [];
  const near = brands.data?.q === q ? brands.data.near : [];
  const starts = brands.data?.q === q ? brands.data.starts : [];
  const similar = [...near, ...starts];
  const medicines = brands.data?.q === q ? brands.data.medicines : null;
  const [startsAllFor, setStartsAllFor] = useState<string | null>(null);
  const startWord = (pq.kind === "name" ? pq.text : q).split(/\s+/)[0] ?? "";
  // "dol": Dolo is one letter away, so those names come after the first two Dol products, not after all nine
  const between = exact.length > NEXT_AFTER && starts.length > 0 && Boolean(brands.data?.next);
  const startsShown = startsAllFor === q ? starts : starts.slice(0, between ? STARTS_BETWEEN : STARTS_SHOWN);
  // a generic found only through a small typo says what it was taken to mean ("paracetmol" -> "paracetamol")
  const corrected = useMemo(() => (generics.length > 0 && pq.kind !== "none" ? data.search.correction(pq.text) : null), [generics, pq]);
  // how many brands share each generic's composition, shown on its card
  const brandCounts = useAsync(() => shards.genericBrands().catch(() => ({}) as Record<string, number>), []);
  // the official list has only combinations that contain what was typed ("diclofenac potassium 50"): say so
  const combinationsOnly = useMemo(() => generics.length > 0 && pq.kind !== "none" && data.search.combinationsOnly(pq.text), [generics, pq]);

  // nothing at all for THIS query, and the brand search didn't fail: that is when the "not in our list yet" help is needed
  // (a name in Hindi or Marathi letters, or a number alone, was never looked up: that says so here instead)
  const unsearchable = conditions.length === 0 && cannotSearch(q);
  const nothing = q.length >= 2 && !unsearchable && current && !brands.error && generics.length === 0 && exact.length === 0 && similar.length === 0 && conditions.length === 0;
  const startsSection = starts.length > 0 && (
    <section data-testid="starts-results">
      <h2>{t(brands.data?.more ? "search.startsWithSome" : "search.startsWith", { q: startWord, n: starts.length })}</h2>
      <p className="small muted" style={{ marginTop: 0 }}>{t("search.didYouMeanNote")}</p>
      <BrandList hits={startsShown} testid="starts-list" />
      {brands.data?.more && <p className="small muted" data-testid="starts-more">{t("search.typeMore")}</p>}
      {startsShown.length < starts.length && (
        <button className="linklike small" type="button" onClick={() => setStartsAllFor(q)} data-testid="starts-show-all">{t("tiers.showAll", { count: starts.length })}</button>
      )}
    </section>
  );
  const navigate = useNavigate();
  useEffect(() => {
    if (!nothing) return;
    // Only while the address still shows THIS search, and the person isn't already typing another one: a slow answer
    // (a typo search finishing when the network comes back) must never replace or wipe a newer search (offline
    // scenario 4, 23 Dec 2026).
    const live = new URLSearchParams(window.location.search).get("q")?.trim() ?? "";
    const box = (document.getElementById("q") as HTMLInputElement | null)?.value.trim() ?? q;
    if (window.location.pathname === "/search" && live === q && box === q) navigate(`/lookup?q=${encodeURIComponent(q)}`, { replace: true });
  }, [nothing, q, navigate]);

  return (
    <div className="stack">
      <h1>{t("search.title")}</h1>
      <SearchBox initial={q} />
      {q.length < 2 ? (
        <p className="muted">{t("search.typeTwo")}</p>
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
          {unsearchable && (
            <section className="stack" style={{ gap: 12 }} data-testid="no-medicine-name">
              <p className="callout warn" role="status">
                <span>{otherScript(q) ? <><strong>{t("search.typeLatin", { q })}</strong> {t("search.typeLatinHow")}</> : t("search.noLetters")}</span>
              </p>
              <div className="row">
                <Link className="btn" to="/photo">{t("lookup.takePhoto")}</Link>
                <Link className="btn secondary" to="/check">{t("lookup.typeIt")}</Link>
              </div>
            </section>
          )}
          {brands.error ? (
            <div className="callout warn" role="alert" data-testid="search-offline">
              <WifiOff size={20} aria-hidden="true" />
              <span>
                {t("search.offline")}{" "}
                <button className="linklike" type="button" onClick={() => setAttempt((n) => n + 1)} data-testid="search-retry">{t("search.retry")}</button>
              </span>
            </div>
          ) : unsearchable ? null : (
            <p role="status" aria-live="polite" data-testid="result-count">
              {!current || nothing
                ? t("search.searching")
                : exact.length + generics.length === 0 && similar.length > 0
                  ? t("search.noExact", { q })
                  : t(exact.length + generics.length === 1 ? "search.countOne" : "search.count", { n: exact.length + generics.length, q })}
            </p>
          )}
          {current && brands.data && brands.data.held.length > 0 && <HeldNote names={brands.data.held} />}
          {exact.length > 0 && (
            <section data-testid="brand-results">
              <h2>{t("search.brands")}</h2>
              <BrandList hits={between ? exact.slice(0, NEXT_AFTER) : exact} testid="brand-list" />
              {exact.length >= 40 && <p className="small muted">{t("search.first40")}</p>}
            </section>
          )}
          {between && startsSection}
          {between && (
            <section data-testid="more-exact">
              <h2>{t("search.moreNamed", { q: startWord, n: exact.length - NEXT_AFTER })}</h2>
              <BrandList hits={exact.slice(NEXT_AFTER)} testid="more-list" />
            </section>
          )}
          {generics.length > 0 && (
            <section data-testid="generic-results">
              <h2>{t("search.generics")}</h2>
              {corrected && <p className="small" data-testid="search-corrected">{t("search.showingFor", { q: corrected })}</p>}
              {combinationsOnly && <p className="callout small" data-testid="combinations-only">{t("search.combinationsOnly", { q: corrected ?? q })}</p>}
              <ul className="result-list stagger">
                {generics.map((m, i) => {
                  const n = brandCounts.data?.[m.id];
                  return (
                    <li key={m.id} style={{ "--i": i } as React.CSSProperties}>
                      <MedicineCard m={m} note={n ? t(n === 1 ? "search.brandCountOne" : "search.brandCount", { n }) : undefined} />
                      {n ? <GenericBrandPeek m={m} count={n} /> : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          {near.length > 0 && (
            <section data-testid="close-results">
              <h2>{t("search.didYouMean")}</h2>
              <p className="small muted" style={{ marginTop: 0 }}>{t("search.didYouMeanNote")}</p>
              {medicines && medicines.length > 1 ? (
                <>
                  <p className="callout warn" role="note" data-testid="different-medicines">
                    <AlertTriangle size={20} aria-hidden="true" />
                    <span>{t("search.differentMedicines", { n: medicines.length })}</span>
                  </p>
                  {medicines.map((m) => (
                    <section key={m.ingredients.join("+")} className="lookalike" data-testid="lookalike-medicine">
                      <h3>{m.ingredients.join(" + ")}</h3>
                      <BrandList hits={m.hits} testid="similar-list" under />
                    </section>
                  ))}
                </>
              ) : (
                <BrandList hits={near} testid="similar-list" />
              )}
            </section>
          )}
          {!between && startsSection}
        </>
      )}
    </div>
  );
}
