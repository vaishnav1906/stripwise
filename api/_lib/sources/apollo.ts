// Apollo Pharmacy: search for a brand, then read the composition from the first few product pages.
// Rules we follow: robots.txt first, an honest bot name, a handful of page loads, and we stop at the first sign of a block.
import { newLeanPage } from "../browser.js";
import { looksBlocked, parseComposition, parseSearchCard } from "../parse.js";
import type { LookupMatch } from "../types.js";
import type { Source } from "./source.js";

const ORIGIN = "https://www.apollopharmacy.in";
const NAME = "Apollo Pharmacy";
const MAX_PRODUCTS = 3;

export const apollo: Source = {
  id: "apollo",
  name: NAME,
  async lookup(query, ctx) {
    // the site's own search is case-sensitive ("Pan 40" finds nothing, "pan 40" does), so always ask in lower case
    const searchUrl = `${ORIGIN}/search-medicines/${encodeURIComponent(query.toLowerCase())}`;

    ctx.emit({ type: "step", id: "rules", label: `Checking ${NAME}'s rules for automated visitors`, state: "running" });
    if (!(await ctx.isAllowed(searchUrl))) {
      ctx.emit({ type: "step", id: "rules", label: `Checking ${NAME}'s rules for automated visitors`, state: "failed", detail: "Not allowed" });
      return { status: "blocked", message: `${NAME} doesn't allow automated visitors here, so I stopped.` };
    }
    ctx.emit({ type: "step", id: "rules", label: `Checking ${NAME}'s rules for automated visitors`, state: "done" });
    if (ctx.aborted()) return { status: "error", message: "Cancelled." };

    ctx.emit({ type: "step", id: "search", label: `Searching ${NAME}`, state: "running" });
    const browser = await ctx.browser();
    const page = await newLeanPage(browser);
    try {
      const response = await page.goto(searchUrl, { waitUntil: "domcontentloaded", timeout: 15_000 });
      const title = await page.title();
      const text = await page.evaluate(() => document.body?.innerText ?? "");
      if (looksBlocked(response?.status() ?? null, title, text)) {
        ctx.emit({ type: "step", id: "search", label: `Searching ${NAME}`, state: "failed", detail: "Blocked" });
        return { status: "blocked", message: `${NAME} is not letting automated visitors in right now, so I stopped.` };
      }
      await page.waitForSelector('a[href^="/medicine/"]', { timeout: 12_000 }).catch(() => null);
      const cards = await page.$$eval('a[href^="/medicine/"]', (links) =>
        links.slice(0, 16).map((a) => ({ href: a.getAttribute("href") ?? "", text: (a as HTMLElement).innerText ?? "" })),
      );

      const seen = new Set<string>();
      const found: { href: string; brand: string; pack?: string; listedPrice?: number; listedPerUnit?: number; mrp?: number }[] = [];
      for (const card of cards) {
        if (seen.has(card.href)) continue;
        seen.add(card.href);
        const parsed = parseSearchCard(card.text);
        if (parsed) found.push({ href: card.href, brand: parsed.name, pack: parsed.pack, listedPrice: parsed.listedPrice, listedPerUnit: parsed.listedPerUnit, mrp: parsed.mrp });
        if (found.length >= MAX_PRODUCTS) break;
      }
      if (found.length === 0) {
        ctx.emit({ type: "step", id: "search", label: `Searching ${NAME}`, state: "done", detail: "No results" });
        const peek = text.replace(/\s+/g, " ").trim().slice(0, 140);
        return { status: "not_found", message: `${NAME} has no result for that name. [diag: http ${response?.status() ?? "?"}, title "${title}", text "${peek}"]` };
      }
      ctx.emit({ type: "step", id: "search", label: `Searching ${NAME}`, state: "done", detail: `${found.length} result${found.length > 1 ? "s" : ""}` });

      ctx.emit({ type: "step", id: "details", label: "Reading the composition", state: "running" });
      const matches: LookupMatch[] = [];
      for (const item of found) {
        if (ctx.aborted()) break;
        const url = `${ORIGIN}${item.href}`;
        let composition: string | undefined;
        if (await ctx.isAllowed(url)) {
          try {
            const res = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15_000 });
            // the composition appears a moment after the page loads
            await page.waitForFunction(() => /composition/i.test(document.body?.innerText ?? ""), { timeout: 8_000 }).catch(() => null);
            const body = await page.evaluate(() => document.body?.innerText ?? "");
            if (looksBlocked(res?.status() ?? null, await page.title(), body)) break;
            composition = parseComposition(body) ?? undefined;
          } catch {
            // one product page failing is fine: we still show what the search page told us
          }
        }
        matches.push({ brand: item.brand, pack: item.pack, composition, listedPrice: item.listedPrice, listedPerUnit: item.listedPerUnit, mrp: item.mrp, source: NAME, url });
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
