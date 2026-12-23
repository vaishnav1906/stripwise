import { createHash } from "node:crypto";
import { copyFileSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

/** The headers vercel.json sends with every response, so the local preview runs under the same security policy. */
function siteHeaders(): Record<string, string> {
  const config = JSON.parse(readFileSync("vercel.json", "utf8")) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
  const all = config.headers.find((h) => h.source === "/(.*)");
  return Object.fromEntries((all?.headers ?? []).map((h) => [h.key, h.value]));
}

/**
 * After the build: the service worker learns this release's files (so every page opens offline once the app has
 * loaded), and 404.html is the app itself, served with a real 404 status for addresses that aren't pages.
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
      const build = createHash("sha256").update(files.join("\n")).digest("hex").slice(0, 12);
      const sw = readFileSync("dist/sw.js", "utf8")
        .replace('const BUILD = "dev";', `const BUILD = "${build}";`)
        .replace("const PRECACHE = [];", `const PRECACHE = ${JSON.stringify(files)};`);
      writeFileSync("dist/sw.js", sw);
      copyFileSync("dist/index.html", "dist/404.html");
      const notFound = readFileSync("dist/404.html", "utf8").replace('<meta charset="UTF-8" />', '<meta charset="UTF-8" />\n    <meta name="robots" content="noindex" />');
      writeFileSync("dist/404.html", notFound);
    },
  };
}

export default defineConfig({
  plugins: [react(), releaseFiles()],
  server: { proxy: { "/api": "http://localhost:3001" } },
  preview: { headers: siteHeaders() },
  test: {
    environment: "node",
    include: ["tests/**/*.test.{ts,tsx}"],
    setupFiles: ["tests/setup.ts"],
    css: false,
  },
});
