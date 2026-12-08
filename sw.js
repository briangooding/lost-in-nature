/*
 * Service worker: makes the app open and work with no signal.
 *  - App shell: network first (so every file comes from the same version), falling
 *    back to the cache when offline or when the network is too slow.
 *  - Map tiles & photos: served from the offline cache first (saved areas),
 *    otherwise fetched and kept in a small rolling cache of recently viewed ones.
 *  - API calls (iNaturalist, Overpass, Nominatim) are never cached here; saved
 *    findings live in IndexedDB instead.
 */
const VERSION = "v11";
const SHELL = `lin-shell-${VERSION}`;
const RUNTIME = "lin-runtime";
const OFFLINE = "lin-offline"; // written by the page when an area is saved
const RUNTIME_MAX = 600;

const SHELL_FILES = [
  "./", "index.html", "css/styles.css", "js/species.js", "js/db.js", "js/sources.js", "js/app.js",
  "vendor/leaflet/leaflet.js", "vendor/leaflet/leaflet.css",
  "vendor/leaflet/images/marker-icon.png", "vendor/leaflet/images/marker-icon-2x.png",
  "vendor/leaflet/images/marker-shadow.png", "vendor/leaflet/images/layers.png", "vendor/leaflet/images/layers-2x.png",
  "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png",
];

self.addEventListener("install", (e) => {
  // cache: "reload" skips the browser's HTTP cache, so a new version never stores stale files
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_FILES.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("lin-shell-") && k !== SHELL) await caches.delete(k);
    await self.clients.claim();
  })());
});

const isTile = (u) => u.hostname.endsWith("tile.openstreetmap.org");
const isPhoto = (u) => /inaturalist/.test(u.hostname);

// Photos saved with an area can come from any host (GBIF links to museum servers)
async function savedCopy(req) {
  if (req.destination !== "image") return null;
  return caches.match(req.url, { cacheName: OFFLINE });
}

async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - RUNTIME_MAX; i++) await cache.delete(keys[i]);
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (isTile(url) || isPhoto(url)) {
    e.respondWith((async () => {
      const hit = (await caches.match(req.url, { cacheName: OFFLINE })) || (await caches.match(req.url, { cacheName: RUNTIME }));
      if (hit) return hit;
      try {
        // fetch with CORS so the cached copy isn't an opaque, quota-heavy response
        let res = await fetch(req.url, { mode: "cors", credentials: "omit" }).catch(() => null);
        if (!res || !res.ok) return fetch(req);
        const c = await caches.open(RUNTIME);
        c.put(req.url, res.clone()).then(() => trim(c));
        return res;
      } catch {
        return new Response("", { status: 504, statusText: "offline" });
      }
    })());
    return;
  }

  if (url.origin !== self.location.origin && req.destination === "image") {
    // any other image: the saved offline copy if there is one, else the network
    e.respondWith(savedCopy(req).then((hit) => hit || fetch(req)));
    return;
  }

  if (url.origin === self.location.origin) {
    // Network first, so the page and its scripts always come from the same version.
    // "no-cache" revalidates with the server (a cheap 304 when nothing changed).
    // Offline, or with no answer within 4 s (weak signal), use the cached copy.
    e.respondWith((async () => {
      const cache = await caches.open(SHELL);
      const net = fetch(req, { cache: "no-cache" }).then((res) => {
        if (res.ok) cache.put(req, res.clone());
        return res;
      });
      const slow = new Promise((resolve) => setTimeout(resolve, 4000, null));
      try {
        const res = await Promise.race([net, slow]);
        if (res) return res;
      } catch { /* offline */ }
      const hit = (await cache.match(req, { ignoreSearch: true })) || (req.mode === "navigate" ? await cache.match("index.html") : null);
      if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
      try { return await net; } catch { return new Response("", { status: 504, statusText: "offline" }); }
    })());
  }
});
