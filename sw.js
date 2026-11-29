// Offline support. Our own files: network first (so deploys show up immediately), cache after a 3s
// timeout or when offline. Fonts: cache first, they never change at a given URL.
const CACHE = "devcoach-v4";
const SHELL = ["./", "index.html", "styles.css", "logic.js", "content.js", "projects.js", "interview.js", "interview-views.js", "exercises.js", "practice-views.js", "app.js", "icon.svg", "favicon.ico", "manifest.webmanifest"];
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
    if (!sameOrigin && cached) return cached;
    const network = fetch(req).then((res) => {
      if (res.ok || res.type === "opaque") cache.put(key, res.clone());
      return res;
    });
    if (!cached) return network;
    const timeout = new Promise((resolve) => setTimeout(() => resolve(cached), 3000));
    return Promise.race([network.catch(() => cached), timeout]);
  }));
});
