// Tenta a internet primeiro (para pegar a versão nova); sem internet, usa a cópia guardada.
const CACHE = "marcacao-1";
const ARQUIVOS = ["./", "index.html", "style.css", "app.js", "calculos.js", "dados.js", "manifest.webmanifest", "icones/icone-180.png", "icones/icone-512.png"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((x) => x.addAll(ARQUIVOS)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((n) => Promise.all(n.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((r) => { if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(CACHE).then((x) => x.put(e.request, copia))); } return r; })
      .catch(async () => (await caches.match(e.request)) ?? Response.error())
  );
});
