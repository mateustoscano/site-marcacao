import test, { beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Roda o sw.js de verdade, com rede, cache e relógio controlados pelo teste.
const codigo = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
let rede, cache, pedir;
const resposta = (texto) => ({ ok: true, texto, clone: () => resposta(texto) });
const passos = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

beforeEach(() => {
  mock.timers.reset();
  mock.timers.enable({ apis: ["setTimeout", "Date"] });
  cache = new Map();
  const ouvintes = {};
  vm.runInNewContext(codigo, {
    self: { addEventListener: (nome, funcao) => (ouvintes[nome] = funcao) },
    caches: { match: async (p) => cache.get(p.url), open: async () => ({ put: async (p, r) => cache.set(p.url, r) }) },
    fetch: (p) => rede(p),
    Response: { error: () => "erro de rede" },
    location: { origin: "https://app" },
    URL, setTimeout, Date,
  });
  // Devolve um objeto que mostra a resposta assim que ela chega.
  pedir = (url) => {
    const pedido = { chegou: undefined };
    ouvintes.fetch({ request: { method: "GET", url }, waitUntil() {}, respondWith: (p) => p.then((r) => (pedido.chegou = r)) });
    return pedido;
  };
});

const nunca = () => new Promise(() => {});

test("sw: rede rápida tem prioridade e atualiza a cópia", async () => {
  cache.set("https://app/app.js", resposta("cópia"));
  rede = async () => resposta("rede");
  const pedido = pedir("https://app/app.js");
  await passos();
  assert.equal(pedido.chegou.texto, "rede");
  assert.equal(cache.get("https://app/app.js").texto, "rede");
});
test("sw: usa a cópia quando a rede não responde em 3 segundos", async () => {
  cache.set("https://app/app.js", resposta("cópia"));
  rede = nunca;
  const pedido = pedir("https://app/app.js");
  mock.timers.tick(2999);
  await passos();
  assert.equal(pedido.chegou, undefined);
  mock.timers.tick(1);
  await passos();
  assert.equal(pedido.chegou.texto, "cópia");
});
test("sw: depois de uma demora, os próximos arquivos não esperam de novo", async () => {
  for (const nome of ["index.html", "app.js"]) cache.set(`https://app/${nome}`, resposta(nome));
  rede = nunca;
  pedir("https://app/index.html");
  mock.timers.tick(3000);
  await passos();
  const segundo = pedir("https://app/app.js");
  mock.timers.tick(0);
  await passos();
  assert.equal(segundo.chegou?.texto, "app.js");
});
test("sw: resposta atrasada ainda atualiza a cópia para a próxima vez", async () => {
  cache.set("https://app/app.js", resposta("cópia"));
  let responder;
  rede = () => new Promise((ok) => (responder = ok));
  pedir("https://app/app.js");
  mock.timers.tick(3000);
  await passos();
  responder(resposta("nova"));
  await passos();
  assert.equal(cache.get("https://app/app.js").texto, "nova");
});
test("sw: sem cópia, continua esperando a rede", async () => {
  let responder;
  rede = () => new Promise((ok) => (responder = ok));
  const pedido = pedir("https://app/app.js");
  mock.timers.tick(3000);
  await passos();
  assert.equal(pedido.chegou, undefined);
  responder(resposta("rede"));
  await passos();
  assert.equal(pedido.chegou.texto, "rede");
});
test("sw: sem internet usa a cópia na hora; sem cópia, devolve erro", async () => {
  cache.set("https://app/app.js", resposta("cópia"));
  rede = async () => { throw new Error("sem internet"); };
  const comCopia = pedir("https://app/app.js"), semCopia = pedir("https://app/outro.js");
  await passos();
  assert.equal(comCopia.chegou.texto, "cópia");
  assert.equal(semCopia.chegou, "erro de rede");
});
