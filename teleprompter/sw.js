/* Service Worker: hält die App-Dateien offline bereit. Er sieht keine Skripte und schickt nichts weg.
   Bei JEDER Änderung an einer App-Datei VERSION hochzählen, sonst bleibt am Telefon die alte Fassung.
   Der Cache-Speicher gehört der ganzen Adresse blumreich.github.io, darum nur eigene Einträge
   (Vorsilbe "teleprompter-") anfassen. */
const VORSILBE = "teleprompter-";
const VERSION = VORSILBE + "1.3.0";
const DATEIEN = ["./", "index.html", "app.css", "app.js", "qr.js", "manifest.webmanifest",
  "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-192.png",
  "icons/icon-maskable-512.png", "icons/apple-touch-icon.png",
  "fonts/Poppins-Regular.woff2", "fonts/Poppins-Medium.woff2", "fonts/Poppins-Bold.woff2"];

self.addEventListener("install", e => {
  // "reload": am Zwischenspeicher des Browsers vorbei, sonst könnten alte Dateien in der neuen Fassung landen
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(DATEIEN.map(d => new Request(d, { cache: "reload" })))));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(n => n.startsWith(VORSILBE) && n !== VERSION).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});
self.addEventListener("message", e => { if (e.data === "aktualisieren") self.skipWaiting(); });
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    const treffer = await c.match(e.request, { ignoreSearch: true });
    if (treffer) return treffer;
    try { return await fetch(e.request); }
    catch (fehler) {
      if (e.request.mode === "navigate") return c.match("index.html");
      throw fehler;
    }
  })());
});
