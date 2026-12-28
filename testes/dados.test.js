import test, { beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
import * as dados from "../dados.js";

// Imita o localStorage do navegador. "recusar" simula falta de espaço em uma chave.
let guardado, recusar;
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (chave) => guardado.get(chave) ?? null,
    setItem(chave, texto) {
      if (recusar(chave)) throw new Error("sem espaço");
      guardado.set(chave, String(texto));
    },
    removeItem: (chave) => guardado.delete(chave),
  },
});
mock.method(console, "error", () => {}); // carregar avisa no console quando não consegue ler
beforeEach(() => { guardado = new Map(); recusar = () => false; dados.carregar(); });

const CHAVE = "marcacao-v1";
const comMeta = (nome) => ({ versao: 1, metas: [{ id: nome, nome, periodos: [{ de: "2026-12-01", ate: null }] }], marcas: {} });
const salvo = () => JSON.parse(guardado.get(CHAVE));

test("restaurar salva o backup e guarda os dados que estavam antes", () => {
  dados.salvar(comMeta("atual"));
  assert.equal(dados.trocar(comMeta("atual"), comMeta("backup")), true);
  assert.deepEqual(salvo(), comMeta("backup"));
  assert.deepEqual(dados.copiaAnterior(), comMeta("atual"));
});
test("desfazer volta os dados e guarda o que foi feito depois de restaurar", () => {
  dados.trocar(comMeta("atual"), comMeta("backup"));
  dados.trocar(comMeta("backup alterado"), dados.copiaAnterior());
  assert.deepEqual(salvo(), comMeta("atual"));
  assert.deepEqual(dados.copiaAnterior(), comMeta("backup alterado"));
});
test("sem espaço para a cópia, não substitui nada", () => {
  dados.salvar(comMeta("atual"));
  recusar = (chave) => chave !== CHAVE;
  assert.equal(dados.trocar(comMeta("atual"), comMeta("backup")), false);
  assert.deepEqual(salvo(), comMeta("atual"));
});
test("sem espaço para o backup, mantém os dados e a cópia que já existia", () => {
  dados.trocar(comMeta("antiga"), comMeta("atual"));
  recusar = (chave) => chave === CHAVE;
  assert.equal(dados.trocar(comMeta("atual"), comMeta("backup")), false);
  assert.deepEqual(salvo(), comMeta("atual"));
  assert.deepEqual(dados.copiaAnterior(), comMeta("antiga"));
});
test("sem cópia guardada, não há o que desfazer", () => assert.equal(dados.copiaAnterior(), null));

test("dados legíveis abrem sem aviso", () => {
  dados.salvar(comMeta("atual"));
  assert.deepEqual(dados.carregar(), { estado: comMeta("atual"), problema: null });
  assert.deepEqual(dados.ilegiveis(), []);
});
test("dados ilegíveis: avisa e guarda o original antes de salvar por cima", () => {
  guardado.set(CHAVE, "{estragado");
  assert.deepEqual(dados.carregar(), { estado: dados.estadoVazio(), problema: "guardado" });
  assert.equal(dados.salvar(comMeta("nova")), true);
  assert.deepEqual(dados.ilegiveis(), ["{estragado"]);
});
test("JSON certo mas fora do formato também é guardado", () => {
  guardado.set(CHAVE, '{"versao":1}');
  assert.equal(dados.carregar().problema, "guardado");
  assert.deepEqual(dados.ilegiveis(), ['{"versao":1}']);
});
test("uma falha nova não sobrescreve a cópia da falha anterior", () => {
  for (const texto of ["primeiro", "segundo", "terceiro"]) { guardado.set(CHAVE, texto); dados.carregar(); }
  assert.deepEqual(dados.ilegiveis(), ["primeiro", "segundo", "terceiro"]);
});
test("abrir de novo com o mesmo conteúdo não repete a cópia", () => {
  guardado.set(CHAVE, "{estragado");
  dados.carregar();
  dados.carregar();
  assert.deepEqual(dados.ilegiveis(), ["{estragado"]);
});
test("sem espaço para guardar o original, não salva nada por cima dele", () => {
  guardado.set(CHAVE, "{estragado");
  recusar = (chave) => chave.includes("com-erro");
  assert.equal(dados.carregar().problema, "sem cópia");
  assert.equal(dados.salvar(comMeta("nova")), false);
  assert.equal(dados.trocar(dados.estadoVazio(), comMeta("backup")), false);
  assert.equal(guardado.get(CHAVE), "{estragado");
  assert.deepEqual(dados.ilegiveis(), ["{estragado"]);
});

// ---------- Duas abas abertas ----------
test("percebe quando outra aba salvou, e só até ler de novo", () => {
  dados.salvar(comMeta("atual"));
  assert.equal(dados.mudouEmOutraAba(), false);
  guardado.set(CHAVE, JSON.stringify(comMeta("outra aba")));
  assert.equal(dados.mudouEmOutraAba(), true);
  assert.deepEqual(dados.carregar().estado, comMeta("outra aba"));
  assert.equal(dados.mudouEmOutraAba(), false);
});
test("falha ao salvar não conta como mudança de outra aba", () => {
  dados.salvar(comMeta("atual"));
  recusar = () => true;
  assert.equal(dados.salvar(comMeta("nova")), false);
  assert.equal(dados.mudouEmOutraAba(), false);
});
test("dados apagados do navegador não contam como mudança: a tela ainda tem a última cópia", () => {
  dados.salvar(comMeta("atual"));
  guardado.delete(CHAVE);
  assert.equal(dados.mudouEmOutraAba(), false);
});
