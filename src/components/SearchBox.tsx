import { Search } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { data } from "../lib/data";
import { findBrands, isOneWord, mergePacks, productQuery, suggestOrder } from "../lib/searchIntent";
import { shards, type NameHit } from "../lib/shards";
import type { Form, Release } from "../lib/types";
import { FormBadge } from "./FormBadge";
import { useT } from "../lib/i18n";
import { packText } from "../lib/localText";

type Suggestion = { key: string; to: string; name: string; detail: string; form: Form; release: Release; kind: "brand" | "generic" };

/** Brands (from the on-demand index) and official generics, as you type. */
async function suggest(q: string): Promise<Suggestion[]> {
  const text = q.trim();
  if (text.length < 2) return [];
  const generics: Suggestion[] = data.search.search(text, 5).map((m) => ({
    key: m.id, to: `/m/${m.id}`, name: m.name, detail: m.unitSize, form: m.parsed.form, release: m.parsed.release, kind: "generic",
  }));
  let brands: NameHit[] = [];
  try {
    // names whose words are what was typed ("Dolo 650" for "dolo") before names that only start the same way
    // ("Dolocam"), each in brand order
    // "650 dolo" is "dolo 650"; "calpol syrup" looks up Calpol and puts its liquids first
    const pq = productQuery(text);
    const typed = pq.kind === "name" ? pq.text : text;
    // one word still being typed: every name it starts is looked at (the file is already loaded), not the first 40
    const oneWord = isOneWord(typed);
    const found = await findBrands(typed, shards.searchNames, oneWord ? 5000 : undefined);
    const ordered = oneWord ? suggestOrder(found.exact, found.rest) : [...found.exact, ...found.rest];
    // another pack of the same product is the same choice here
    brands = (await mergePacks(ordered.slice(0, 12), shards.product)).slice(0, 8);
  } catch {
    brands = []; // offline and not saved yet: generics still work
  }
  const b: Suggestion[] = brands.map((h) => ({ key: h.id, to: `/p/${h.shard}/${h.id}`, name: h.name, detail: h.pack, form: h.form, release: h.release, kind: "brand" }));
  return [...b, ...generics];
}

export function SearchBox({ initial = "", autoFocus = false }: { initial?: string; autoFocus?: boolean }) {
  const [q, setQ] = useState(initial);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const navigate = useNavigate();
  const listId = useId();
  const seq = useRef(0);
  const box = useRef<HTMLInputElement>(null);
  /** the search sent from this box whose page hasn't appeared yet */
  const sent = useRef<string | null>(null);
  const t = useT();

  useEffect(() => {
    const n = ++seq.current;
    const t = window.setTimeout(() => {
      void suggest(q).then((s) => {
        if (n === seq.current) {
          setItems(s);
          setActive(-1);
        }
      });
    }, 120);
    return () => window.clearTimeout(t);
  }, [q]);

  // The box stays in place from one search to the next and takes over the page's search when that page appears (a new
  // search, or Back). Text typed since the search was sent is newer than the page: it is kept, never wiped.
  const page = useRef(initial);
  useEffect(() => {
    if (initial === page.current) return;
    const typedSince = sent.current === initial && box.current !== null && box.current.value.trim() !== initial;
    sent.current = null;
    page.current = initial;
    if (typedSince) return;
    setQ(initial);
    setOpen(false);
    box.current?.blur(); // the results are up: a phone's keyboard closes
  }, [initial]);

  const go = (to: string) => {
    setOpen(false);
    navigate(to);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (open && active >= 0 && items[active]) return go(items[active].to);
    const text = q.trim();
    if (text) {
      sent.current = text;
      go(`/search?q=${encodeURIComponent(text)}`);
    } else box.current?.focus(); // nothing typed: back to the box, rather than nowhere
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, items.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, -1));
    } else if (e.key === "Escape") setOpen(false);
  };

  const showList = open && items.length > 0 && q.trim().length >= 2;

  return (
    <form className="search suggest-wrap" role="search" onSubmit={submit}>
      <label className="sr-only" htmlFor="q">
        {t("search.label")}
      </label>
      <input
        ref={box}
        id="q"
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKey}
        placeholder={t("search.placeholder")}
        autoComplete="off"
        autoFocus={autoFocus}
        enterKeyHint="search"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
      />
      <button className="btn" type="submit">
        <Search size={18} aria-hidden="true" /> {t("search.button")}
      </button>
      {showList && (
        <ul className="suggestions" id={listId} role="listbox" data-testid="suggestions">
          {items.map((s, i) => (
            <li
              key={`${s.kind}-${s.key}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={i === active ? "active" : ""}
              style={{ "--i": i } as React.CSSProperties}
              onMouseDown={(e) => {
                e.preventDefault();
                go(s.to);
              }}
              data-kind={s.kind}
            >
              <span className="s-name">
                {s.name}
                {s.kind === "generic" && <span className="s-tag"> · {t("search.generic")}</span>}
              </span>
              <span className="s-detail">
                <FormBadge form={s.form} release={s.release} /> {s.kind === "generic" && `${t("list.janAushadhi")} · `}{packText(t.lang, s.detail)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
