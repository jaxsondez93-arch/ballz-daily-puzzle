const scope = new URL(self.registration.scope);
const prefix = "outshoot:" + scope.href + ":";
const cacheName = prefix + "19";
const offlineFiles = [
  "index.html", "manifest.webmanifest", "privacy.html", "version.json", "puzzles.json",
  "icon-192.png", "icon-512.png", "icon-maskable-512.png", "icon-192.png?v=18", "icon-512.png?v=18",
  "parallax.js?v=18", "scenery.js?v=18", "board.js?v=18", "app.js?v=19",
  "physics/box2d.js?v=18", "physics/sim.js?v=18", "physics/engine_constants.json",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(offlineFiles)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith(prefix) && key !== cacheName).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;

  const network = fetch(request);
  event.waitUntil(network.then((response) => {
    if (!response.ok) return;
    const copy = response.clone();
    return caches.open(cacheName).then((cache) => cache.put(request, copy));
  }).catch(() => { /* No background cache write is needed when offline. */ }));
  event.respondWith(network.catch(async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(request);
    if (cached) return cached;
    if (request.mode === "navigate" && (url.pathname === scope.pathname || url.pathname === scope.pathname + "index.html")) {
      return await cache.match("index.html") || Response.error();
    }
    return Response.error();
  }));
});
