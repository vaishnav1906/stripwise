// MedPlus Mart: search for a brand, then read composition, pack and MRP from the first few product pages.
// Same rules as every source: robots.txt first, an honest bot name, a handful of page loads, stop at the first sign of a block.
// NOTE: MedPlus's terms ask for written authorization before reproducing site content, so this source is OFF unless
// LOOKUP_SOURCES includes "medplus". See README.
import { newLeanPage } from "../browser.js";
import { looksBlocked, parseMedplusProduct } from "../parse.js";
import type { LookupMatch } from "../types.js";
import type { Source } from "./source.js";

const ORIGIN = "https://www.medplusmart.com";
const NAME = "MedPlus Mart";
const MAX_PRODUCTS = 3;

/** The site's own search address: /searchAll/ followed by base64 of "A::<query>". */
export function medplusSearchUrl(query: string): string {
  return `${ORIGIN}/searchAll/${Buffer.from(`A::${query}`).toString("base64")}`;
}

export const medplus: Source = {
  id: "medplus",
  name: NAME,
  async lookup(query, ctx) {
    const searchUrl = medplusSearchUrl(query);
    const step = (state: "running" | "done" | "failed", detail?: string) =>
      ctx.emit({ type: "step", id: "search", label: `Searching ${NAME}`, state, detail });

    ctx.emit({ type: "step", id: "rules", label: `Checking ${NAME}'s rules for automated visitors`, state: "running" });
    if (!(await ctx.isAllowed(searchUrl))) {
      ctx.emit({ type: "step", id: "rules", label: `Checking ${NAME}'s rules for automated visitors`, state: "failed", detail: "Not allowed" });
      return { status: "blocked", message: `${NAME} doesn't allow automated visitors here, so I stopped.` };
    }
    ctx.emit({ type: "step", id: "rules", label: `Checking ${NAME}'s rules for automated visitors`, state: "done" });
    if (ctx.aborted()) return { status: "error", message: "Cancelled." };

    step("running");
    const browser = await ctx.browser();
    const page = await newLeanPage(browser);
    try {
      const response = await page.goto(searchUrl, { waitUntil: "domcontentloaded", timeout: 15_000 });
      const text = await page.evaluate(() => document.body?.innerText ?? "");
      if (looksBlocked(response?.status() ?? null, await page.title(), text)) {
        step("failed", "Blocked");
        return { status: "blocked", message: `${NAME} is not letting automated visitors in right now, so I stopped.` };
      }
      await page.waitForSelector('a[href^="/product/"]', { timeout: 12_000 }).catch(() => null);
      const cards = await page.$$eval('a[href^="/product/"]', (links) =>
        links.slice(0, 12).map((a) => ({ href: a.getAttribute("href") ?? "", text: (a as HTMLElement).innerText ?? "" })),
      );
      const seen = new Set<string>();
      const found: { href: string; brand: string }[] = [];
      for (const c of cards) {
        if (seen.has(c.href)) continue;
        seen.add(c.href);
        // the link text is "<MAKER>\n\n<BRAND>": the brand is the last line
        const lines = c.text.split("\n").map((l) => l.trim()).filter(Boolean);
        const brand = lines[lines.length - 1];
        if (brand) found.push({ href: c.href, brand });
        if (found.length >= MAX_PRODUCTS) break;
      }
      if (found.length === 0) {
        step("done", "No results");
        return { status: "not_found", message: `${NAME} showed no results for that name.` };
      }
      step("done", `${found.length} result${found.length > 1 ? "s" : ""}`);

      ctx.emit({ type: "step", id: "details", label: "Reading the composition", state: "running" });
      const matches: LookupMatch[] = [];
      for (const item of found) {
        if (ctx.aborted()) break;
        const url = `${ORIGIN}${item.href}`;
        if (!(await ctx.isAllowed(url))) continue;
        try {
          const res = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15_000 });
          // the menu also says "Compositions", so wait for the product's own composition AND its MRP
          await page.waitForFunction(() => { const t = document.body?.innerText ?? ""; return /Composition\s+\S/.test(t) && /MRP\s*\d/.test(t); }, { timeout: 8_000 }).catch(() => null);
          const body = await page.evaluate(() => document.body?.innerText ?? "");
          if (looksBlocked(res?.status() ?? null, await page.title(), body)) break;
          const p = parseMedplusProduct(body);
          const perUnit = p.mrp && p.packQty ? Math.round((p.mrp / p.packQty) * 100) / 100 : undefined;
          matches.push({ brand: item.brand, pack: p.pack, composition: p.composition, listedPrice: p.mrp, listedPerUnit: perUnit, mrp: p.mrp, source: NAME, url });
        } catch {
          matches.push({ brand: item.brand, source: NAME, url });
        }
      }
      const withComposition = matches.filter((m) => m.composition).length;
      ctx.emit({ type: "step", id: "details", label: "Reading the composition", state: withComposition > 0 ? "done" : "failed", detail: withComposition > 0 ? undefined : "Not shown" });
      if (withComposition === 0) return { status: "not_found", message: "I found the brand but couldn't read its composition." };
      return { status: "ok", matches };
    } finally {
      await page.close().catch(() => undefined);
    }
  },
};
