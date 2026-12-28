// Search result extras (QA verdict after round 3, items 1 and 3):
//   - every brand card says what is in it and who makes it, read from the same data files the product pages use, and
//     when the card comes on screen, the others in turn after that (so a long list doesn't fetch every file at once);
//   - an official generic's card shows the cheapest brands with exactly its composition, so a search by ingredient
//     shows brands too.
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { compareGroup } from "../lib/compare";
import { useT, unitName } from "../lib/i18n";
import { rupeesPerUnit } from "../lib/money";
import { ingredientsFromDescriptor } from "../lib/pharmacistCard";
import { shardOf } from "../lib/canonical";
import { shards } from "../lib/shards";
import type { Medicine } from "../lib/types";

/** Cards further down wait for their turn, one every TURN_MS, after those on screen */
const FIRST_TURN_MS = 700;
const TURN_MS = 80;
const waiting = new Set<() => void>();
let ticking = false;
function inTurn(run: () => void): () => void {
  waiting.add(run);
  const next = () => {
    const [first] = waiting;
    if (!first) {
      ticking = false;
      return;
    }
    waiting.delete(first);
    first();
    setTimeout(next, TURN_MS);
  };
  if (!ticking) {
    ticking = true;
    setTimeout(next, FIRST_TURN_MS);
  }
  return () => void waiting.delete(run);
}

/** The person asked their phone to save data, or is on a very slow connection: only what is on screen is loaded */
function savingData(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return Boolean(c?.saveData || /2g/.test(c?.effectiveType ?? ""));
}

/** true once the element has come near the screen; with `inTurnToo`, soon after the page opens even if it hasn't, so a
 *  screen reader, a printout or a screenshot doesn't meet blank lines */
function useOnScreen<T extends Element>(inTurnToo = false): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    if (typeof IntersectionObserver === "undefined") {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setSeen(true);
        io.disconnect();
      }
    }, { rootMargin: "200px" });
    io.observe(el);
    const leave = inTurnToo && !savingData() ? inTurn(() => setSeen(true)) : undefined;
    return () => {
      io.disconnect();
      leave?.();
    };
  }, [seen, inTurnToo]);
  return [ref, seen];
}

/** Syrups and suspensions are labelled per 5 ml (one teaspoon): "Paracetamol 24 mg/ml" reads as "120 mg/5 ml" */
const PER_5ML = new Set(["syrup", "suspension", "solution", "liquid", "emulsion"]);
export function per5ml(text: string, form: string): string {
  if (!PER_5ML.has(form)) return text;
  return text.replace(/(\d+(?:\.\d+)?) (mg|mcg|g)\/ml\b/g, (_, v: string, u: string) => `${Math.round(Number(v) * 5 * 1000) / 1000} ${u}/5 ml`);
}

/** "Paracetamol 650 mg · Micro Labs Ltd" for a brand card */
export function BrandComposition({ id, shard }: { id: string; shard: string }) {
  const [ref, seen] = useOnScreen<HTMLParagraphElement>(true);
  const [text, setText] = useState<{ what: string; maker: string } | null>(null);
  useEffect(() => {
    if (!seen) return;
    let live = true;
    shards
      .product(id, shard)
      .then((found) => {
        if (live && found) setText({ what: per5ml(ingredientsFromDescriptor(found.group.descriptor).join(" + "), found.group.form), maker: found.product.manufacturer });
      })
      .catch(() => undefined); // offline and not saved: the card still has its name, form and pack
    return () => {
      live = false;
    };
  }, [seen, id, shard]);
  return (
    <p ref={ref} className="small composition" data-testid="brand-composition" style={{ margin: "4px 0 0" }}>
      {text ? (
        <>
          <span>{text.what}</span>
          {text.maker && <span className="muted"> · {text.maker}</span>}
        </>
      ) : (
        <span className="muted">&nbsp;</span>
      )}
    </p>
  );
}

/** Under an official generic's card: its cheapest brands with exactly the same composition (and release label), never
 *  one whose price carries a warning, then a link to all of them */
export function GenericBrandPeek({ m, count }: { m: Medicine; count?: number }) {
  const t = useT();
  const [ref, seen] = useOnScreen<HTMLDivElement>();
  const [brands, setBrands] = useState<{ id: string; name: string; price: number | null; unit: string }[] | null>(null);
  useEffect(() => {
    if (!seen || !m.canonicalKey) return;
    let live = true;
    shards
      .group(m.canonicalKey)
      .then((group) => {
        if (!live || !group || group.review || !group.products.some((p) => p.id === m.id)) return;
        const c = compareGroup(group, m.id);
        // three different names: another pack, or another maker's product of the same name, is in the full list
        const names = new Set<string>();
        const ok = c.tier2
          .filter((a) => !a.unusuallyCheap && !a.conflictRange && !a.unusuallyHigh && a.product.unitPrice !== null)
          .filter((a) => !names.has(a.product.name.toLowerCase()) && names.add(a.product.name.toLowerCase()))
          .slice(0, 3);
        setBrands(ok.map((a) => ({ id: a.product.id, name: a.product.name, price: a.product.unitPrice, unit: a.product.unitType })));
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [seen, m.canonicalKey, m.id]);
  if (!m.canonicalKey) return null;
  return (
    <div ref={ref} className="small brand-peek" data-testid="brand-peek">
      {brands && brands.length > 0 && (
        <>
          <span className="muted">{t("search.cheapestBrands")}</span>{" "}
          {brands.map((b, i) => (
            <span key={b.id}>
              {i > 0 && " · "}
              <Link to={`/p/${shardOf(m.canonicalKey!)}/${b.id}`} data-testid="peek-brand">{b.name}</Link>
              {b.price !== null && <span className="muted"> {rupeesPerUnit(b.price)}/{unitName(t.lang, b.unit)}</span>}
            </span>
          ))}
          {/* a single one is already linked right here */}
          {count && count > 1 ? (
            <>
              {" · "}
              <Link to={`/m/${m.id}`} data-testid="peek-all">{t("search.allBrands", { n: count })}</Link>
            </>
          ) : null}
        </>
      )}
    </div>
  );
}
