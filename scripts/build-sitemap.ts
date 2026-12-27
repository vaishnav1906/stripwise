// Pages that carry the noindex header (search, stores, lists: see vercel.json) are left out.
// Writes public/sitemap.xml: the app's fixed pages, every condition page and every official medicine page.
// Runs before each build, so the list always matches the shipped data. No dates: the file changes only when pages do.
import { readFileSync, writeFileSync } from "node:fs";
import { CONDITIONS } from "../src/lib/conditions";

export const SITE = "https://stripwise-info.vercel.app";
const PAGES = ["/", "/check", "/photo", "/conditions", "/coverage", "/about", "/privacy"];

export function sitemapPaths(): string[] {
  const file = JSON.parse(readFileSync("src/data/medicines.json", "utf8")) as { rows: [string, ...unknown[]][] };
  return [...PAGES, ...CONDITIONS.map((c) => `/conditions/${c.id}`), ...file.rows.map(([code]) => `/m/ja-${code}`)];
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapPaths()
  .map((p) => `  <url><loc>${esc(SITE + p)}</loc></url>`)
  .join("\n")}\n</urlset>\n`;
writeFileSync("public/sitemap.xml", xml);
console.log(`Sitemap: ${sitemapPaths().length} pages.`);
