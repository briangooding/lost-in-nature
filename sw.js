/*
 * Service worker: makes the app open and work with no signal.
 *  - App shell: served from cache, refreshed in the background when online.
 *  - Map tiles & photos: served from the offline cache first (saved areas),
 *    otherwise fetched and kept in a small rolling cache of recently viewed ones.
 *  - API calls (iNaturalist, Overpass, Nominatim) are never cached here; saved
 *    findings live in IndexedDB instead.
 */
const VERSION = "v2";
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
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("lin-shell-") && k !== SHELL) await caches.delete(k);
    await self.clients.claim();
  })());
});

const isTile = (u) => u.hostname.endsWith("tile.openstreetmap.org");
const isPhoto = (u) => /inaturalist/.test(u.hostname);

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

  if (url.origin === self.location.origin) {
    // stale-while-revalidate: instant from cache, update in the background
    e.respondWith((async () => {
      const cache = await caches.open(SHELL);
      const hit = await cache.match(req, { ignoreSearch: true });
      const net = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
      if (hit) { e.waitUntil(net); return hit; }
      const res = await net;
      if (res) return res;
      if (req.mode === "navigate") return cache.match("index.html");
      return new Response("", { status: 504, statusText: "offline" });
    })());
  }
});
