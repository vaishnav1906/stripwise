// QA batch 5C (deep QA of 27 Dec 2026): page titles and addresses, the card as text, suggestions, notes, translations.
import { readFileSync } from "node:fs";
import { match, pathToRegexp } from "path-to-regexp";
import { describe, expect, it } from "vitest";
import { notFoundHtml, pageHeads, pageHtml, shellHtml } from "../scripts/build-pages";
import { DICTS } from "../src/lib/i18n";
import { canonicalFor, pageTitle, SITE } from "../src/lib/pageAddress";
import { buildCard, buildListCard, cardLines } from "../src/lib/pharmacistCard";
import { findBrands, isOneWord, suggestOrder } from "../src/lib/searchIntent";
import type { Product, ProductGroup } from "../src/lib/shardTypes";
import { createShardReader } from "../src/lib/shards";

type Route = { source: string; destination?: string; headers?: { key: string; value: string }[] };
const vercel = JSON.parse(readFileSync("vercel.json", "utf8")) as { rewrites: Route[]; headers: Route[] };
const home = readFileSync("index.html", "utf8");
const pages = pageHeads();
const sitemap = [...readFileSync("public/sitemap.xml", "utf8").matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1].replace(SITE, "") || "/");
/** The file Vercel serves for an address */
const fileFor = (path: string) => {
  for (const r of vercel.rewrites) {
    const hit = match<Record<string, string>>(r.source)(path);
    if (hit) return r.destination!.replace(/:(\w+)/g, (_, k: string) => hit.params[k]);
  }
  return null;
};

describe("each page's HTML carries its own title and address, before the app runs", () => {
  it("every page in the sitemap has a file of its own, and /strip is in it", () => {
    const files = new Set(["/index.html", ...pages.map((p) => `${p.path}.html`)]);
    expect(sitemap).toContain("/strip");
    expect(sitemap.filter((p) => !files.has(fileFor(p) ?? ""))).toEqual([]);
    expect(new Set(pages.map((p) => p.path)).size).toBe(pages.length);
  });
  it("names itself, once, and never the home page", () => {
    for (const p of [pages.find((x) => x.path === "/about")!, pages.find((x) => x.path === "/m/ja-28")!, pages.find((x) => x.path === "/conditions/thyroid")!]) {
      const html = pageHtml(home, p);
      expect(html.match(/rel="canonical" href="[^"]*"/g)).toEqual([`rel="canonical" href="${SITE}${p.path}"`]);
      expect(html).toContain(`property="og:url" content="${SITE}${p.path}"`);
      expect(html.match(/<title>/g)).toHaveLength(1);
      expect(html).not.toContain("<title>StripWise: same medicine");
      expect(html).toContain("not medical advice"); // the picture's text or the description
      expect(html).toContain('<div id="root"></div>');
    }
  });
  it("a name can't break out of the HTML", () => {
    const html = pageHtml(home, { path: "/x", title: 'A "b" <script>$&', description: "<i>" });
    expect(html).toContain("<title>A &quot;b&quot; &lt;script&gt;$&amp; · StripWise</title>");
    expect(html).not.toContain("<i>");
  });
  it("unlisted pages, brand pages and the 404 page name no address; the 404 page asks not to be listed", () => {
    for (const html of [shellHtml(home), notFoundHtml(home), ...pages.filter((p) => p.unlisted).map((p) => pageHtml(home, p))]) expect(html).not.toMatch(/canonical|og:url/);
    expect(notFoundHtml(home)).toContain('<meta name="robots" content="noindex" />');
    expect(fileFor("/p/vd/br-4oid1e")).toBe("/app.html");
  });
  it("the pages without an address are exactly those with a noindex rule", () => {
    const noindex = (path: string) => vercel.headers.some((h) => !("has" in h) && h.headers!.some((x) => x.key === "X-Robots-Tag") && pathToRegexp(h.source).test(path));
    for (const p of pages) {
      expect(noindex(p.path), p.path).toBe(Boolean(p.unlisted));
      expect(canonicalFor(p.path), p.path).toBe(p.unlisted ? null : SITE + p.path);
    }
  });
  it("the home page keeps the title it had", () => expect(home).toContain(`<title>${pageTitle("")}</title>`));
});

const P = (o: Partial<Product>): Product => ({ id: "x", source: "brand", name: "X", manufacturer: "M", mrp: 34.27, unitPrice: 2.28, unitType: "tablet", unitSize: "strip of 15 tablets", ...o }) as Product;
describe("the pharmacist card can be read as text", () => {
  const group = { key: "k", descriptor: "levothyroxine=0.05 mg | tablet | immediate", form: "tablet", release: "immediate", nti: true, products: [] } as unknown as ProductGroup;
  it("has every line that is painted: both medicines, prices, composition and the warning", () => {
    const card = buildCard({ group, prescribed: P({ name: "Thyro 50" }), equivalent: P({ id: "ja-1", source: "pmbi", name: "Levothyroxine", drugCode: 123 }), brandAsOf: "(Nov 2022)", pmbiAsOf: "(Dec 2026)" });
    const text = cardLines(card).map((l) => `${l.label}: ${l.value}`).join("\n");
    for (const l of [...card.prescribed!, ...card.composition, ...card.equivalent!]) expect(text).toContain(l.value);
    expect(text).toContain(card.warning!);
    expect(text).toContain("50 mcg");
  });
  it("covers the card for a whole list too", () => {
    const card = buildListCard([{ name: "Dolo 650", descriptor: "paracetamol=650 mg | tablet | immediate", choice: "Jan Aushadhi", careful: false }]);
    expect(cardLines(card)).toEqual([{ label: "Dolo 650", value: "Paracetamol 650 mg (tablet). Jan Aushadhi" }]);
  });
});

describe("suggestions while one word is being typed", () => {
  const reader = createShardReader(async (p) => JSON.parse(readFileSync(`public${p}`, "utf8")));
  const top = async (q: string) => {
    const f = await findBrands(q, reader.searchNames, 5000);
    return suggestOrder(f.exact, f.rest);
  };
  it("'dol' offers Dolo as well as Dol", async () => {
    const names = (await top("dol")).slice(0, 8).map((h) => h.name);
    expect(names[0]).toMatch(/^Dol /);
    expect(names.some((n) => /^Dolo 650/.test(n) || /^Dolo 500/.test(n))).toBe(true);
  });
  it.each(["dolo", "pan", "calpol"])("a complete name still comes first: %s", async (q) => {
    expect((await top(q)).slice(0, 4).every((h) => h.name.toLowerCase().split(/[^a-z0-9]/)[0] === q)).toBe(true);
  });
  it("only the order changes: nothing is added, lost or repeated", async () => {
    const f = await findBrands("dol", reader.searchNames, 5000);
    const ids = suggestOrder(f.exact, f.rest).map((h) => h.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual([...f.exact, ...f.rest].map((h) => h.id).sort());
  });
  it("a name with its strength keeps the usual order", () => expect([isOneWord("dol"), isOneWord("dolo 650"), isOneWord("pan40")]).toEqual([true, false, false]));
});

describe("wording", () => {
  const keys = ["common.monthNote", "card.asText", "card.alt", "store.listTitle", "footer.prices", "footer.source", "footer.independent"];
  const sheet = readFileSync("docs/qa/round2/review-package/language-review-package.csv", "utf8");
  it.each(keys)("%s is in all three languages and awaits review", (k) => {
    for (const lang of ["hi", "mr"] as const) expect(DICTS[lang][k]).toMatch(/[\u0900-\u097f]/);
    expect(sheet).toMatch(new RegExp(`,${k.replace(".", "\\.")},.*batch 5C\\): new\\. AWAITING`));
  });
  it("30 days is what the figures use", () => {
    expect(DICTS.en["common.monthNote"]).toContain("30 days");
    for (const f of ["src/lib/household.ts", "src/lib/money.ts", "src/lib/compare.ts"]) expect(readFileSync(f, "utf8")).toContain("* 30");
  });
});
