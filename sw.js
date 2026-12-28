// Tenta a internet primeiro (para pegar a versão nova); sem internet ou com ela lenta, usa a cópia guardada.
const CACHE = "marcacao-1";
const ESPERA = 3000; // milissegundos
const ARQUIVOS = ["./", "index.html", "style.css", "app.js", "calculos.js", "dados.js", "manifest.webmanifest", "icones/icone-180.png", "icones/icone-512.png"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((x) => x.addAll(ARQUIVOS)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((n) => Promise.all(n.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  const rede = fetch(e.request);
  // Mesmo se a resposta chegar atrasada, atualiza a cópia para a próxima vez.
  e.waitUntil(rede.then((r) => { if (r.ok) { const copia = r.clone(); return caches.open(CACHE).then((x) => x.put(e.request, copia)); } }).catch(() => {}));
  e.respondWith(responder(e.request, rede));
});

// O app carrega em etapas. Depois de uma demora, os próximos arquivos usam a cópia direto
// por alguns segundos; senão, cada etapa esperaria 3 segundos de novo.
let copiaDiretaAte = 0;

async function responder(pedido, rede) {
  const espera = new Promise((pronto) => setTimeout(pronto, Date.now() < copiaDiretaAte ? 0 : ESPERA, "demorou"));
  try {
    const resposta = await Promise.race([rede, espera]);
    if (resposta !== "demorou") return resposta;
    copiaDiretaAte = Date.now() + 10000;
  } catch {} // sem internet: tenta a cópia
  return (await caches.match(pedido)) ?? rede.catch(() => Response.error());
}
