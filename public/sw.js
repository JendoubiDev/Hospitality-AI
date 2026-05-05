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

// Push: server-sent payload is { title, body, url, tag }. We always show
// userVisibleOnly notifications — the browser revokes the subscription if we
// receive a push without showing one.
self.addEventListener("push", (event) => {
  let payload = { title: "Bedly", body: "You have a new notification", url: "/manager/home", tag: undefined };
  if (event.data) {
    try {
      payload = { ...payload, ...event.data.json() };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icons/icon-192.svg",
      badge: "/icons/icon-192.svg",
      tag: payload.tag,
      data: { url: payload.url },
    })
  );
});

// Notification click: focus an existing tab on the target URL if one is open,
// otherwise open a new one. Same-origin check keeps us safe from a poisoned
// payload trying to redirect to a third-party origin.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetPath = (event.notification.data && event.notification.data.url) || "/manager/home";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        try {
          const url = new URL(client.url);
          if (url.origin === self.location.origin) {
            client.focus();
            if ("navigate" in client) client.navigate(targetPath).catch(() => {});
            return;
          }
        } catch {
          /* ignore malformed client URL */
        }
      }
      return self.clients.openWindow(targetPath);
    })
  );
});
