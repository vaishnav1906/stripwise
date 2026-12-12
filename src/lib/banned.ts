// Prohibited fixed-dose combinations (Section 26A, Drugs and Cosmetics Act, 1940): the matching rules, shared by the
// data build (which keeps banned products out of every comparison) and the app (which warns when someone checks one).
// The rules are made from data/curated/banned-fdcs.json by scripts/ingest/banned.ts and served at /data/banned.json.
import type { Parsed, Release } from "./types";

/** release: the ban names a release type ("Aceclofenac (SR) + Paracetamol", "... dispersible tablets"): only that type is banned */
export type BannedRule = { salts: string[]; variants: number[][]; form: string | null; release: Release | null; notification: string; date: string };

const sameSalt = (a: string, b: string) => a === b || a.startsWith(b + " ") || b.startsWith(a + " ");
const toMg = (s?: { value: number; unit: string }) => (!s ? NaN : s.unit === "mcg" || s.unit === "µg" ? s.value / 1000 : s.unit === "g" ? s.value * 1000 : s.value);

/** The ban a parsed product falls under, if any: exactly the same ingredients (no more, no fewer), and the named
 *  strengths and form where the notification gives them. */
export function bannedRuleFor(parsed: Parsed, rules: BannedRule[]): BannedRule | null {
  const comps = parsed.components;
  if (comps.length < 2) return null;
  for (const r of rules) {
    if (r.salts.length !== comps.length) continue;
    // pair each banned ingredient with a different product ingredient
    const used = new Set<number>();
    const order: number[] = [];
    let ok = true;
    for (const s of r.salts) {
      const i = comps.findIndex((c, k) => !used.has(k) && sameSalt(c.salt, s));
      if (i < 0) { ok = false; break; }
      used.add(i);
      order.push(i);
    }
    if (!ok) continue;
    if (r.form && r.form !== parsed.form) continue;
    if (r.release && r.release !== parsed.release) continue;
    if (r.variants.length) {
      const mg = order.map((i) => toMg(comps[i].strength));
      const hit = r.variants.some((v) => v.every((x, k) => Math.abs(x - mg[k]) < 1e-6 * Math.max(1, x)));
      if (!hit) continue;
    }
    return r;
  }
  return null;
}
