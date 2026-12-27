// After the build: gives every page that can be listed its own HTML file, with its own title, description and address.
// Before this, all pages were sent the home page's title and named the home page as their canonical address, so a
// crawler or a link preview that doesn't run the app saw one page (deep QA). The app itself is the same in every file.
//
// Pages that aren't listed here (a brand's page, /p/...) get app.html, which names no canonical address: the app adds
// the right one when it opens. 404.html is that same file, asking not to be listed.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { CONDITIONS, isRestricted } from "../src/lib/conditions";
import { DICTS } from "../src/lib/i18n";
import { pageTitle, SITE } from "../src/lib/pageAddress";

const en = DICTS.en;
const NOT_ADVICE = "Information only, not medical advice.";

export type PageHead = { path: string; title: string; description: string; /** asks not to be listed (see vercel.json) */ unlisted?: true };

const FIXED: PageHead[] = [
  { path: "/check", title: en["nav.check"], description: `Type the composition, pack size and price printed on your strip, and see products with exactly the same composition. ${NOT_ADVICE}` },
  { path: "/photo", title: en["photo.title"], description: `Point your camera at the composition on your strip. The photo is read on your phone and never uploaded. ${NOT_ADVICE}` },
  { path: "/strip", title: en["strip.title"], description: `Where to find the composition, price, batch and expiry date on a medicine strip. ${NOT_ADVICE}` },
  { path: "/conditions", title: en["cond.title"], description: `Medicines commonly used for everyday conditions, and when to see a doctor. ${NOT_ADVICE} Not a diagnosis.` },
  { path: "/coverage", title: en["nav.coverage"], description: "Which medicines and prices StripWise covers, where they come from, and how old they are." },
  { path: "/about", title: en["about.pageTitle"], description: "How StripWise decides that two medicines have exactly the same composition, and where its prices come from." },
  { path: "/privacy", title: "Privacy notice", description: "What StripWise keeps on your device, what leaves it, and when." },
  { path: "/search", title: en["search.title"], description: `Search medicines by brand or ingredient. ${NOT_ADVICE}`, unlisted: true },
  { path: "/lookup", title: en["lookup.title"], description: NOT_ADVICE, unlisted: true },
  { path: "/stores", title: en["store.title"], description: "Jan Aushadhi Kendras by PIN code, and pharmacies near you.", unlisted: true },
  { path: "/list", title: en["household.title"], description: "Your medicines, saved only on this device.", unlisted: true },
  { path: "/list/print", title: en["list.showPharmacist"], description: "Your medicines, saved only on this device.", unlisted: true },
];

/** Every page with a file of its own, except the home page (index.html as it is) */
export function pageHeads(): PageHead[] {
  const meds = JSON.parse(readFileSync("src/data/medicines.json", "utf8")) as { rows: [string, string, ...unknown[]][] };
  return [
    ...FIXED,
    ...CONDITIONS.map((c) => ({
      path: `/conditions/${c.id}`,
      title: c.name.en,
      description: isRestricted(c)
        ? `${c.name.en}: medicines for this need a doctor's prescription. ${NOT_ADVICE} Not a diagnosis.`
        : `${c.name.en}: medicines commonly used, and when to see a doctor. ${NOT_ADVICE} Not a diagnosis.`,
    })),
    ...meds.rows.map(([code, name]) => ({
      path: `/m/ja-${code}`,
      title: name,
      description: `${name}: the official Jan Aushadhi price and pack, and how its composition is matched. ${NOT_ADVICE}`,
    })),
  ];
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Replaces exactly one place in the built HTML; anything else means index.html changed and this script must follow */
function swap(html: string, find: RegExp, put: string): string {
  const n = html.match(new RegExp(find.source, "g"))?.length ?? 0;
  if (n !== 1) throw new Error(`build-pages: expected one ${find.source} in index.html, found ${n}`);
  return html.replace(find, () => put);
}

const CANONICAL = /\n\s*<link rel="canonical" href="[^"]*" \/>/;
const OG_URL = /\n\s*<meta property="og:url" content="[^"]*" \/>/;

/** The app's HTML for a page whose address isn't known when it is built */
export const shellHtml = (home: string) => swap(swap(home, CANONICAL, ""), OG_URL, "");

export function pageHtml(home: string, page: PageHead): string {
  const title = esc(pageTitle(page.title));
  let html = page.unlisted ? shellHtml(home) : home;
  html = swap(html, /<title>[^<]*<\/title>/, `<title>${title}</title>`);
  html = swap(html, /<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${esc(page.description)}" />`);
  html = swap(html, /<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${title}" />`);
  html = swap(html, /<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${esc(page.description)}" />`);
  if (page.unlisted) return html;
  const url = esc(SITE + page.path);
  html = swap(html, CANONICAL, `\n    <link rel="canonical" href="${url}" />`);
  return swap(html, OG_URL, `\n    <meta property="og:url" content="${url}" />`);
}

export const notFoundHtml = (home: string) => swap(shellHtml(home), /<meta charset="UTF-8" \/>/, '<meta charset="UTF-8" />\n    <meta name="robots" content="noindex" />');

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const home = readFileSync("dist/index.html", "utf8");
  const write = (file: string, html: string) => {
    mkdirSync(dirname(`dist/${file}`), { recursive: true });
    writeFileSync(`dist/${file}`, html);
  };
  const pages = pageHeads();
  for (const p of pages) write(`${p.path.slice(1)}.html`, pageHtml(home, p));
  write("app.html", shellHtml(home));
  write("404.html", notFoundHtml(home));
  console.log(`Pages: ${pages.length} with their own title and address.`);
}
