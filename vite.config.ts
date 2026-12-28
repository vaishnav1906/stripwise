import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { match, pathToRegexp } from "path-to-regexp";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

type Route = { source: string; destination?: string; has?: { type: string; key: string }[]; headers?: { key: string; value: string }[] };

/** The local preview follows vercel.json as Vercel does: the same redirects and headers, a page's own HTML file, and 404.html for the rest. */
function likeVercel(): Plugin {
  return {
    name: "stripwise-like-vercel",
    configurePreviewServer(server) {
      const config = JSON.parse(readFileSync("vercel.json", "utf8")) as { headers: Route[]; rewrites: Route[]; redirects: Route[] };
      const fill = (to: string, params: Record<string, string>) => to.replace(/:(\w+)/g, (_, k: string) => params[k] ?? "");
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url ?? "/", "http://localhost");
        for (const r of config.redirects) {
          const hit = match<Record<string, string>>(r.source)(url.pathname);
          if (!hit) continue;
          const [path, hash] = fill(r.destination ?? "/", hit.params).split("#");
          res.writeHead(308, { Location: path + url.search + (hash ? `#${hash}` : "") });
          return res.end();
        }
        for (const h of config.headers) {
          if (!pathToRegexp(h.source).test(url.pathname) || !(h.has ?? []).every((c) => url.searchParams.has(c.key))) continue;
          for (const { key, value } of h.headers ?? []) res.setHeader(key, value);
        }
        if (existsSync(`dist${decodeURIComponent(url.pathname)}`) && url.pathname !== "/") return next();
        for (const r of config.rewrites) {
          const hit = match<Record<string, string>>(r.source)(url.pathname);
          if (!hit) continue;
          const file = fill(r.destination ?? "", hit.params);
          if (!existsSync(`dist${file}`)) break;
          req.url = file + url.search;
          return next();
        }
        if (url.pathname.startsWith("/api/")) return next();
        res.statusCode = 404;
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.end(readFileSync("dist/404.html"));
      });
    },
  };
}

/**
 * After the build: the service worker learns this release's files, so every page opens offline once the app has
 * loaded. (scripts/build-pages.ts then writes each page's own HTML, and 404.html.)
 */
function releaseFiles(): Plugin {
  return {
    name: "stripwise-release-files",
    apply: "build",
    closeBundle() {
      const files = readdirSync("dist/assets")
        .filter((f) => f.endsWith(".js") || f.endsWith(".css"))
        .sort()
        .map((f) => `/assets/${f}`);
      const build = createHash("sha256").update(files.join("\n")).update(readFileSync("dist/data/banned.json")).digest("hex").slice(0, 12);
      const sw = readFileSync("dist/sw.js", "utf8")
        .replace('const BUILD = "dev";', `const BUILD = "${build}";`)
        .replace("const PRECACHE = [];", `const PRECACHE = ${JSON.stringify(files)};`);
      writeFileSync("dist/sw.js", sw);
    },
  };
}

export default defineConfig({
  plugins: [react(), releaseFiles(), likeVercel()],
  server: { proxy: { "/api": "http://localhost:3001" } },
  test: {
    environment: "node",
    include: ["tests/**/*.test.{ts,tsx}"],
    setupFiles: ["tests/setup.ts"],
    css: false,
    // some tests read all 1,296 data files; with every test file running at once that can take longer than the usual 5 s
    testTimeout: 30_000,
  },
});
