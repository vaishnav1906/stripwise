// StripWise service worker: makes the app installable and quick to open. It only keeps the app's own files.
// The live lookup (/api/) and every other site always go straight to the network.
// The build fills in BUILD (a hash of the built files) and PRECACHE (every page's code and style), see vite.config.ts.
const BUILD = "dev";
const PRECACHE = [];
const SHELL = `stripwise-shell-${BUILD}`;
const DATA = "stripwise-data-v1";
/** Medicine data files kept for offline use, the most recently fetched first; older ones are dropped (about 7 MB at most). */
const DATA_LIMIT = 400;
/** Shorter than the page's own limit for a silent request (STALL_MS in src/lib/getJson.ts) */
const SLOW_MS = 5000;
const START = ["/", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/favicon.ico",
  // the list of banned medicines: Check compares nothing without it, so it is saved from the first visit
  "/data/banned.json"];

self.addEventListener("install", (event) => {
  // "no-cache": each file is checked with the server. During a deployment a browser could be told that a new file doesn't
  // exist, and keep that answer for a year (batch 8B); this also replaces such an answer in the browser's own cache.
  const files = [...START, ...PRECACHE].map((url) => new Request(url, { cache: "no-cache" }));
  event.waitUntil(caches.open(SHELL).then((cache) => cache.addAll(files)).then(() => self.skipWaiting()));
});

/**
 * Keeps this release's files and the previous release's (a page still open from it can fetch its pages), moves saved
 * medicine data from older caches into the data cache, and drops everything else.
 */
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      const shells = names.filter((n) => n.startsWith("stripwise-shell-") && n !== SHELL);
      const keep = new Set([SHELL, DATA, shells[shells.length - 1]]);
      const data = await caches.open(DATA);
      for (const name of names) {
        if (keep.has(name)) continue;
        const old = await caches.open(name);
        for (const req of await old.keys()) {
          if (!new URL(req.url).pathname.startsWith("/data/") || (await data.match(req))) continue;
          const res = await old.match(req);
          if (res) await data.put(req, res);
        }
        await caches.delete(name);
      }
      await trim(data);
      await self.clients.claim();
    })(),
  );
});

/** Drop the data files fetched longest ago once there are more than DATA_LIMIT (a saved file is moved to the end each time it is fetched again). */
async function trim(cache) {
  const keys = await cache.keys();
  for (const req of keys.slice(0, Math.max(0, keys.length - DATA_LIMIT))) await cache.delete(req);
}

/** Save a copy, and keep the worker alive until it is saved. The saved one is replaced only once the whole new one has
 *  arrived: a connection cut half way used to leave nothing (batch 11A). */
function keep(event, cacheName, key, res) {
  if (!res || !res.ok) return;
  const copy = res.clone();
  event.waitUntil(
    caches.open(cacheName).then(async (cache) => {
      await copy.clone().blob();
      await cache.delete(key);
      await cache.put(key, copy);
      if (cacheName === DATA) await trim(cache);
    }),
  );
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // live data: never cached

  // pages: the newest version when online, the saved one when offline
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          // only the home page is saved: every other page's HTML has its own title, and any page opens from the home page's
          if (url.pathname !== "/") return res;
          if (res.ok) keep(event, SHELL, "/", res);
          return res;
        })
        .catch(() => caches.match("/", { ignoreVary: true })),
    );
    return;
  }

  // medicine data files: the newest copy when online (the data is rebuilt under the same names), the saved one offline
  if (url.pathname.startsWith("/data/")) {
    const saved = () => caches.match(req, { ignoreVary: true });
    const fresh = fetch(req).then((res) => {
      keep(event, DATA, req, res);
      return res;
    });
    // a connection that is up but doesn't answer: the saved copy, if there is one, rather than waiting on
    const late = new Promise((resolve) => setTimeout(resolve, SLOW_MS)).then(saved).then((hit) => hit || fresh);
    late.catch(() => undefined);
    event.respondWith(Promise.race([fresh, late]).catch(saved));
    return;
  }

  // built files carry a hash in their name, so a saved copy is always the right one
  if (url.pathname.startsWith("/assets/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(req, { ignoreVary: true }).then(
        (hit) =>
          hit ||
          fetch(req, { cache: "no-cache" }).then((res) => {
            keep(event, SHELL, req, res);
            return res;
          }),
      ),
    );
  }
});
