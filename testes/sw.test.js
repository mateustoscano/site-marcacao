import test, { beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import vm from "node:vm";

// Roda o sw.js de verdade, com rede, cache e relógio controlados pelo teste.
const codigo = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
let rede, cache, pedir, instalar, guardados;
const resposta = (texto) => ({ ok: true, texto, clone: () => resposta(texto) });
const passos = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

beforeEach(() => {
  mock.timers.reset();
  mock.timers.enable({ apis: ["setTimeout", "Date"] });
  cache = new Map();
  const ouvintes = {};
  const chave = (p) => new URL(p.url ?? p, "https://app/").href;
  vm.runInNewContext(codigo, {
    self: { addEventListener: (nome, funcao) => (ouvintes[nome] = funcao), skipWaiting() {} },
    caches: { match: async (p) => cache.get(chave(p)), open: async () => ({ put: async (p, r) => cache.set(chave(p), r), addAll: async (lista) => (guardados = [...lista]) }) },
    fetch: (p) => rede(p),
    Response: { error: () => "erro de rede" },
    location: { origin: "https://app" },
    URL, setTimeout, Date,
  });
  // Devolve um objeto que mostra a resposta assim que ela chega.
  instalar = () => ouvintes.install({ waitUntil: (p) => p });
  pedir = (url, mode = "cors") => {
    const pedido = { chegou: undefined };
    ouvintes.fetch({ request: { method: "GET", url, mode }, waitUntil() {}, respondWith: (p) => p.then((r) => (pedido.chegou = r)) });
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
test("sw: guarda todos os arquivos que o app usa, e todos existem", async () => {
  instalar();
  await passos();
  const ler = (nome) => readFileSync(new URL(`../${nome}`, import.meta.url), "utf8");
  const usados = [
    ...[...ler("index.html").matchAll(/(?:href|src)="([^"#:]+)"/g)].map((x) => x[1]),
    ...JSON.parse(ler("manifest.webmanifest")).icons.map((x) => x.src),
    ...["app.js", "dados.js", "calculos.js"].flatMap((nome) => [...ler(nome).matchAll(/from "\.\/([^"]+)"/g)].map((x) => x[1])),
  ];
  assert.ok(usados.includes("dados.js") && usados.includes("style.css"));
  assert.deepEqual(usados.filter((nome) => !guardados.includes(nome)), []);
  assert.deepEqual(guardados.filter((nome) => !existsSync(new URL(`../${nome}`, import.meta.url))), []);
});
test("sw: sem internet, a página abre também com ?texto e com index.html no endereço", async () => {
  cache.set("https://app/", resposta("página"));
  rede = async () => { throw new Error("sem internet"); };
  const pedidos = ["https://app/", "https://app/?origem=notas", "https://app/index.html"].map((url) => pedir(url, "navigate"));
  await passos();
  assert.deepEqual(pedidos.map((p) => p.chegou.texto), ["página", "página", "página"]);
});
test("sw: abrir com ?texto atualiza a cópia da página, sem criar outra", async () => {
  cache.set("https://app/", resposta("velha"));
  rede = async () => resposta("nova");
  pedir("https://app/?origem=notas", "navigate");
  await passos();
  assert.deepEqual([...cache].map(([url, r]) => [url, r.texto]), [["https://app/", "nova"]]);
});
test("sw: abrir outro arquivo do site não troca a cópia da página", async () => {
  cache.set("https://app/", resposta("página"));
  rede = async () => resposta("leia-me");
  pedir("https://app/README.md", "navigate");
  await passos();
  assert.equal(cache.get("https://app/").texto, "página");
});
