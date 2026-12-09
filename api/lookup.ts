// Live lookup (beta): for a medicine that isn't in our list, ask a pharmacy's public pages in a headless browser.
// It streams progress as one JSON object per line, so the screen can show honest steps while it works.
// It always stops (never works around) a block, and the app then shows a "sorry" screen with other ways to check.
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Browser } from "puppeteer-core";
import { launchBrowser } from "./_lib/browser.js";
import { allow, TtlCache } from "./_lib/limits.js";
import { cleanQuery } from "./_lib/parse.js";
import { isAllowed } from "./_lib/robots.js";
import { apollo } from "./_lib/sources/apollo.js";
import { medplus } from "./_lib/sources/medplus.js";
import type { Source, SourceResult } from "./_lib/sources/source.js";
import type { LookupEvent } from "./_lib/types.js";

const ALL_SOURCES: Record<string, Source> = { apollo, medplus };
const TOTAL_TIME_MS = 40_000;
const answers = new TtlCache<LookupEvent[]>(6 * 60 * 60 * 1000);

/** The live scraper runs only when ENABLE_LIVE_SCRAPER is exactly "true" (and LOOKUP_DISABLED isn't set). */
export function liveScraperEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.ENABLE_LIVE_SCRAPER === "true" && env.LOOKUP_DISABLED !== "1";
}

function enabledSources(): Source[] {
  const ids = (process.env.LOOKUP_SOURCES ?? "medplus").split(",").map((s) => s.trim()).filter(Boolean);
  return ids.map((id) => ALL_SOURCES[id]).filter((s): s is Source => Boolean(s));
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  res.setHeader("content-type", "application/x-ndjson; charset=utf-8");
  res.setHeader("cache-control", "no-store");
  res.setHeader("x-content-type-options", "nosniff");
  const emit = (e: LookupEvent) => {
    if (!res.writableEnded) res.write(`${JSON.stringify(e)}\n`);
  };
  const stop = (status: number, e: LookupEvent) => {
    res.statusCode = status;
    emit(e);
    res.end();
  };

  if (req.method !== "GET") return stop(405, { type: "result", status: "error", message: "Use GET." });
  // the app asks once whether live lookup is on, so it never shows a button that can only say "switched off"
  if (new URL(req.url ?? "/", "http://localhost").searchParams.get("status") === "1") {
    return stop(200, { type: "status", enabled: liveScraperEnabled() });
  }
  // OFF unless explicitly switched on (ENABLE_LIVE_SCRAPER=true): pharmacy sites' terms ask for written permission
  if (!liveScraperEnabled()) {
    return stop(200, { type: "result", status: "disabled", message: "Live lookup is switched off right now." });
  }
  const url = new URL(req.url ?? "/", "http://localhost");
  const query = cleanQuery(url.searchParams.get("q"));
  if (!query) return stop(400, { type: "result", status: "error", message: "Type a medicine name (2 to 60 letters or digits)." });

  const ip = String(req.headers["x-forwarded-for"] ?? req.socket.remoteAddress ?? "unknown").split(",")[0].trim();
  if (!allow(ip)) {
    res.setHeader("retry-after", "60");
    return stop(429, { type: "result", status: "busy", message: "Too many lookups. Please try again in a minute." });
  }

  const key = query.toLowerCase();
  const saved = answers.get(key);
  if (saved) {
    emit({ type: "step", id: "saved", label: "Found a recent answer", state: "done" });
    saved.forEach(emit);
    return void res.end();
  }

  let closed = false;
  const state: { browser: Browser | null } = { browser: null };
  res.on("close", () => {
    closed = true;
    void state.browser?.close().catch(() => undefined);
  });
  const timer = setTimeout(() => {
    closed = true;
    void state.browser?.close().catch(() => undefined);
  }, TOTAL_TIME_MS);

  try {
    const sources = enabledSources();
    let last: SourceResult = { status: "not_found", message: "No source is switched on." };
    for (const source of sources) {
      if (closed) break;
      last = await source.lookup(query, {
        emit,
        aborted: () => closed,
        isAllowed: (u) => isAllowed(u),
        browser: async () => (state.browser ??= await launchBrowser()),
      });
      if (last.status === "ok") break;
    }
    if (closed && last.status !== "ok") {
      emit({ type: "result", status: "error", message: "That took too long, so I stopped." });
    } else if (last.status === "ok") {
      const result: LookupEvent = { type: "result", status: "ok", source: last.matches[0]?.source ?? "", matches: last.matches, at: new Date().toISOString() };
      answers.set(key, [result]);
      emit(result);
    } else {
      emit({ type: "result", status: last.status, message: last.message });
    }
  } catch (err) {
    emit({ type: "result", status: "error", message: err instanceof Error && closed ? "That took too long, so I stopped." : "Something went wrong while looking it up." });
  } finally {
    clearTimeout(timer);
    await state.browser?.close().catch(() => undefined);
    res.end();
  }
}
