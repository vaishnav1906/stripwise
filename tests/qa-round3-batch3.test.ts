// QA round 3, batch 3: hardening and polish. Security policy, real 404s, robots and sitemap, the service worker's
// limits, price formatting, and the new wording in all three languages.
import { readFileSync } from "node:fs";
import { pathToRegexp } from "path-to-regexp";
import { describe, expect, it } from "vitest";
import { CONDITIONS } from "../src/lib/conditions";
import { DICTS } from "../src/lib/i18n";
import { perUnitText } from "../src/lib/money";

type Route = { source: string; destination?: string };
type Vercel = { trailingSlash?: boolean; rewrites: Route[]; redirects: Route[]; headers: (Route & { headers: { key: string; value: string }[] })[] };
const vercel = JSON.parse(readFileSync("vercel.json", "utf8")) as Vercel;

/** Vercel reads route sources with path-to-regexp 6 (the version installed with the Vercel tooling). */
const isAppPage = (path: string) => vercel.rewrites.some((r) => pathToRegexp(r.source).test(path));

describe("real 404s (M11)", () => {
  it("every route pattern is one Vercel accepts (a trailing \"/?\" made the first preview fail)", () => {
    for (const r of [...vercel.rewrites, ...vercel.redirects, ...vercel.headers]) expect(() => pathToRegexp(r.source), r.source).not.toThrow();
  });

  it("addresses ending in / are redirected to the address without it, so they reach the same page", () => {
    expect(vercel.trailingSlash).toBe(false);
  });

  it("every page of the app is served the app", () => {
    for (const p of ["/", "/search", "/check", "/photo", "/list", "/list/print", "/coverage", "/strip", "/stores", "/conditions", "/conditions/acidity", "/about", "/privacy", "/lookup", "/m/ja-1", "/p/ab/cd"]) {
      expect(isAppPage(p), p).toBe(true);
    }
  });

  it("addresses that aren't pages are not rewritten, so they get the 404 page with a 404 status", () => {
    for (const p of ["/bogus", "/robots.txt", "/sitemap.xml", "/search/extra", "/m", "/m/a/b", "/wp-admin", "/conditions/a/b", "/.env"]) {
      expect(isAppPage(p), p).toBe(false);
    }
  });
});

describe("security policy (H5)", () => {
  const all = vercel.headers.find((h) => h.source === "/(.*)")!.headers;
  const csp = all.find((h) => h.key === "Content-Security-Policy")?.value ?? "";
  const directive = (name: string) => csp.split(";").map((d) => d.trim()).find((d) => d.startsWith(`${name} `)) ?? "";

  it("is sent with every response", () => {
    expect(csp).not.toBe("");
  });

  it("allows only the app's own scripts, plus WebAssembly for the photo reader: no inline scripts, no eval", () => {
    expect(directive("script-src")).toBe("script-src 'self' 'wasm-unsafe-eval'");
    expect(csp).not.toContain("'unsafe-inline'");
    expect(csp).not.toContain("'unsafe-eval'");
  });

  it("connects only to the app itself and the OpenStreetMap pharmacy search", () => {
    expect(directive("connect-src")).toBe("connect-src 'self' https://overpass-api.de");
  });

  it("can't be framed, and forms and the base address can't point elsewhere", () => {
    expect(directive("frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(directive("form-action")).toBe("form-action 'self'");
    expect(directive("base-uri")).toBe("base-uri 'self'");
    expect(directive("object-src")).toBe("object-src 'none'");
  });

  it("keeps the other security headers", () => {
    const keys = all.map((h) => h.key);
    for (const k of ["X-Content-Type-Options", "Referrer-Policy", "X-Frame-Options", "Permissions-Policy"]) expect(keys).toContain(k);
  });
});

describe("robots.txt and sitemap (M11)", () => {
  it("robots.txt allows the site and names the sitemap", () => {
    const robots = readFileSync("public/robots.txt", "utf8");
    expect(robots).toMatch(/^User-agent: \*$/m);
    expect(robots).toMatch(/^Sitemap: https:\/\/stripwise-info\.vercel\.app\/sitemap\.xml$/m);
  });

  it("the sitemap lists the fixed pages, every condition and every official medicine, and only real pages", () => {
    const xml = readFileSync("public/sitemap.xml", "utf8");
    const locs = [...xml.matchAll(/<loc>https:\/\/stripwise-info\.vercel\.app([^<]*)<\/loc>/g)].map((m) => m[1]);
    const rows = (JSON.parse(readFileSync("src/data/medicines.json", "utf8")) as { rows: unknown[] }).rows;
    expect(locs).toContain("/");
    expect(locs).toContain("/check");
    for (const c of CONDITIONS) expect(locs).toContain(`/conditions/${c.id}`);
    expect(locs.filter((p) => p.startsWith("/m/ja-"))).toHaveLength(rows.length);
    expect(new Set(locs).size).toBe(locs.length);
    for (const p of locs) expect(isAppPage(p), p).toBe(true);
  });
});

describe("service worker (M13)", () => {
  const sw = readFileSync("public/sw.js", "utf8");

  it("keeps medicine data in its own cache, with a limit", () => {
    expect(sw).toContain('const DATA = "stripwise-data-v1"');
    expect(sw).toMatch(/const DATA_LIMIT = \d+;/);
    expect(sw).toContain("await trim(data)");
  });

  it("has the placeholders the build fills in (this release's files, saved on install)", () => {
    expect(sw).toContain('const BUILD = "dev";');
    expect(sw).toContain("const PRECACHE = [];");
    expect(readFileSync("vite.config.ts", "utf8")).toContain("const PRECACHE = ${JSON.stringify(files)};");
  });

  it("never caches the live lookup or a failed page", () => {
    expect(sw).toContain('if (url.pathname.startsWith("/api/")) return;');
    expect(sw).toContain('if (res.ok) keep(event, SHELL, "/", res);');
  });
});

describe("price formatting (M6)", () => {
  it("per-unit prices always have two decimals, three only below ₹0.10", () => {
    expect(perUnitText(0.908, "tablet")).toBe("₹0.91 per tablet");
    expect(perUnitText(1.7, "ml")).toBe("₹1.70 per ml");
    expect(perUnitText(37.5, "vial")).toBe("₹37.50 per vial");
    expect(perUnitText(1234.5, "vial")).toBe("₹1,234.50 per vial");
    expect(perUnitText(0.045, "ml")).toBe("₹0.045 per ml");
  });
});

describe("new wording", () => {
  const keys = [
    "common.pageFailed", "common.tryAgain", "common.githubNote", "footer.report", "footer.openSource",
    "check.didYouMean", "check.noUnit", "check.useUnit", "check.badParams", "check.param.p", "check.param.n", "check.param.d",
    "notFound.condition", "search.countOne", "photo.tipBefore",
  ];

  it("exists in English, Hindi and Marathi, with the same placeholders", () => {
    for (const k of keys) {
      for (const lang of ["en", "hi", "mr"] as const) expect(DICTS[lang][k], `${lang} ${k}`).toBeTruthy();
      const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
      expect(vars(DICTS.hi[k]), k).toBe(vars(DICTS.en[k]));
      expect(vars(DICTS.mr[k]), k).toBe(vars(DICTS.en[k]));
    }
  });

  it("Hindi and Marathi versions are on the review sheet, marked as awaiting native-speaker review", () => {
    const sheet = readFileSync("docs/qa/round2/review-package/language-review-package.csv", "utf8");
    for (const k of keys) expect(sheet, k).toMatch(new RegExp(`,${k.replace(/\./g, "\\.")},.*batch 3\\): new\\. AWAITING NATIVE-SPEAKER REVIEW`));
  });

  it("the live lookup, which is switched off, is no longer promised", () => {
    for (const lang of ["en", "hi", "mr"] as const) {
      expect(DICTS[lang]["coverage.callout"]).not.toMatch(/live lookup|लाइव खोज|लाइव्ह शोध/);
      expect(DICTS[lang]["lookup.useStrip"]).not.toMatch(/^\d\./);
    }
  });

  it("the GitHub report link says it needs an account and is public", () => {
    expect(DICTS.en["common.githubNote"]).toMatch(/account/);
    expect(DICTS.en["common.githubNote"]).toMatch(/public/);
    expect(DICTS.en["footer.report"]).toMatch(/GitHub/);
  });
});
