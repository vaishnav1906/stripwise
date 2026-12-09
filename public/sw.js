// StripWise service worker: makes the app installable and quick to open. It only keeps the app's own files.
// The live lookup (/api/) and every other site always go straight to the network.
const CACHE = "stripwise-shell-v2";
const SHELL = ["/", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/favicon.ico"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** Save a copy, and keep the worker alive until it is saved. */
function keep(event, key, res) {
  if (!res || !res.ok) return;
  const copy = res.clone();
  event.waitUntil(caches.open(CACHE).then((cache) => cache.put(key, copy)));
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
          keep(event, "/", res);
          return res;
        })
        .catch(() => caches.match("/", { ignoreVary: true })),
    );
    return;
  }

  // medicine data files: the newest copy when online (the data is rebuilt under the same names), the saved one offline
  if (url.pathname.startsWith("/data/")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          keep(event, req, res);
          return res;
        })
        .catch(() => caches.match(req, { ignoreVary: true })),
    );
    return;
  }

  // built files carry a hash in their name, so a saved copy is always the right one
  if (url.pathname.startsWith("/assets/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(req, { ignoreVary: true }).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            keep(event, req, res);
            return res;
          }),
      ),
    );
  }
});
