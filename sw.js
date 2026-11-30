/* Lets the installed app open with no connection (the game assets, the puzzle list, everything already
   visited) -- network first so a visitor who's online always gets the current puzzle rotation, falling back
   to whatever was cached the last time this exact file was fetched. */
const CACHE = "outshoot-v12"; // bump this on any deploy that changes how files reference each other --
// "network first" still means an in-flight page can serve one fetch from the new deploy and another from
// whatever this cache already held, mixing an old file with a new one. Bumping it forces every file to be
// refetched together instead of serving that stale mix (confirmed: an old parallax.js paired with a new
// index.html reproduced a moving-ground, missing-clouds report that the current code doesn't have).

self.addEventListener("install", (e) => { self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => { if (res.ok) caches.open(CACHE).then((c) => c.put(e.request, res.clone())); return res; })
      .catch(() => caches.match(e.request))
  );
});
