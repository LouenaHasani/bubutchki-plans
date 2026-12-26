/* Keeps Bubutchki's Day Planner working without internet.
   Change VERSION whenever you change a file, so phones pick up the new version. */
const VERSION = "dp-2026-12-26-3";
const FILES = [
  "./", "./index.html", "./styles.css", "./lang.js", "./lang/de.js", "./lang/it.js", "./lang/fr.js", "./app.js", "./plans.js", "./help.js", "./needs.js", "./errands.js", "./live.js", "./forecast.js", "./weather.js", "./slots.json", "./planner.js", "./feel.js", "./purr.mp3", "./manifest.webmanifest",
  "./translate.js", "./translate/pack.js", "./translate/store.js", "./translate/worker.js", "./translate/read.js", "./translate/words.js", "./translate/words-de.js", "./translate/words-it.js", "./translate/words-fr.js", "./translate/meaning.js", "./translate/pieces.txt", "./translate/ort.wasm.min.js", "./translate/ort-wasm-simd-threaded.mjs",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/maskable-512.png", "./icons/apple-touch-icon.png",
  "./fonts/atkinson-hyperlegible-latin-400-normal.woff2", "./fonts/atkinson-hyperlegible-latin-700-normal.woff2", "./fonts/fredoka-latin-600-normal.woff2"
];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
// only its own old copies: the recipe app is on the same website and keeps its copy there too
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("dp-") && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
/* try the network first so new plans show up right away; fall back to the saved copy offline */
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  // the translator's big files: translate/worker.js keeps them itself, in a store that stays when the app changes
  if (new URL(req.url).pathname.includes("/translate/pack/")) return;
  const key = req.mode === "navigate" ? "./index.html" : req;
  e.respondWith(caches.open(VERSION).then(cache =>
    fetch(req).then(res => { if (res && res.ok) cache.put(key, res.clone()); return res; })
      .catch(() => cache.match(key, {ignoreSearch: true}))
  ));
});
