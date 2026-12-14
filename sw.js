// Caches the app so it opens instantly and loads even with poor signal.
// Bump VERSION whenever you change any app file so phones pick up the update.
const VERSION = "v10";
const FILES = ["./", "./index.html", "./config.js", "./jspdf.umd.min.js", "./pdf-lib.min.js", "./exifr.lite.js", "./ocr/tesseract.min.js", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  // Network first (skipping the browser cache), cache as fallback, so updates show up right away when online.
  e.respondWith(fetch(e.request.url, { cache: "no-cache" }).then(r => { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request)));
});
