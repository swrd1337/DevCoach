// Offline support: app shell precached; same-origin files are served from cache and refreshed in the
// background (stale-while-revalidate), so a new deploy shows up on the next visit.
const CACHE = "devcoach-v2";
const SHELL = ["./", "index.html", "styles.css", "logic.js", "content.js", "projects.js", "interview.js", "app.js", "icon.svg", "favicon.ico", "manifest.webmanifest"];
const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && !FONT_HOSTS.includes(url.hostname)) return; // external links: straight to network
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const key = req.mode === "navigate" ? "index.html" : req;
    const cached = await cache.match(key);
    const fresh = fetch(req).then((res) => {
      if (res.ok || res.type === "opaque") cache.put(key, res.clone());
      return res;
    }).catch(() => cached);
    // Fonts never change at a given URL: cache-first. Our own files: stale-while-revalidate.
    return cached || fresh;
  }));
});
