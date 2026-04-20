// __BUILD_VERSION__ is injected at build time (e.g. via next.config.js publicRuntimeConfig
// or a build script). If not present, falls back to "1" so the service worker still works.
const CACHE_NAME = "bedly-v" + (self.__BUILD_VERSION__ || Date.now().toString());
const OFFLINE_URL = "/manager/home";

// Install: cache the offline page
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll([OFFLINE_URL]))
  );
  self.skipWaiting();
});

// Activate: clean old caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fetch: network-first, fallback to cache
self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;

  event.respondWith(
    fetch(event.request).catch(() =>
      caches.match(OFFLINE_URL).then((response) => response || new Response("Offline", { status: 503 }))
    )
  );
});
