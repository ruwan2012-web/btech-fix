/* BTech Fix — offline app shell cache */
const CACHE = "btechfix-v5";
const SHELL = [
  "./",
  "./index.html",
  "./css/app.css",
  "./js/i18n.js",
  "./js/store.js",
  "./js/ui.js",
  "./js/lookup.js",
  "./js/ocr.js",
  "./js/views.js",
  "./js/app.js",
  "./manifest.webmanifest",
  "./assets/icon.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Only handle same-origin requests; Telegram API etc. always go to network.
  if (url.origin !== self.location.origin) return;
  // Server-side helpers / test files are never cached.
  if (/\/(tests|vendor)\//.test(url.pathname)) return;

  // Network-first for pages & app JS/CSS so updates appear on next load,
  // falling back to the cache when offline.
  event.respondWith(
    fetch(req).then((res) => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
      }
      return res;
    }).catch(() =>
      caches.match(req).then((cached) => cached || (req.mode === "navigate" ? caches.match("./index.html") : Response.error()))
    )
  );
});
