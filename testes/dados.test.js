import test, { beforeEach } from "node:test";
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
beforeEach(() => { guardado = new Map(); recusar = () => false; });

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
