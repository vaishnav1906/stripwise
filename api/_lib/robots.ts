// Before touching any site, read its robots.txt and obey it. If it can't be read reliably, we stay away.
import robotsParser from "robots-parser";

export const BOT_NAME = "StripWiseBot";
export const USER_AGENT = `${BOT_NAME}/1.0 (+https://github.com/vaishnav1906/stripwise)`;

type Cached = { at: number; allowed: (url: string) => boolean };
const cache = new Map<string, Cached>();
const TTL_MS = 60 * 60 * 1000;

export type Fetcher = (url: string, init: { headers: Record<string, string>; signal?: AbortSignal }) => Promise<{ status: number; text: () => Promise<string> }>;

/** Is our bot allowed to open this URL? Respects robots.txt (and treats an unreadable one as "no"). */
export async function isAllowed(url: string, fetcher: Fetcher = fetch as unknown as Fetcher, now = Date.now()): Promise<boolean> {
  const origin = new URL(url).origin;
  let entry = cache.get(origin);
  if (!entry || now - entry.at > TTL_MS) {
    entry = { at: now, allowed: await load(origin, fetcher) };
    cache.set(origin, entry);
  }
  return entry.allowed(url);
}

async function load(origin: string, fetcher: Fetcher): Promise<(url: string) => boolean> {
  try {
    const res = await fetcher(`${origin}/robots.txt`, { headers: { "user-agent": USER_AGENT }, signal: AbortSignal.timeout(6000) });
    if (res.status === 404 || res.status === 410 || (res.status >= 400 && res.status < 500)) return () => true; // no rules published
    if (res.status !== 200) return () => false; // server trouble: be careful
    const robots = robotsParser(`${origin}/robots.txt`, await res.text());
    return (url) => robots.isAllowed(url, BOT_NAME) !== false;
  } catch {
    return () => false;
  }
}

export function clearRobotsCache() {
  cache.clear();
}
