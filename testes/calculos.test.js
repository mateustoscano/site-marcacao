import test from "node:test";
import assert from "node:assert/strict";
import * as c from "../calculos.js";
import { validar, gerarExemplo } from "../dados.js";

const marca = { em: null, depois: false };
const estado = {
  versao: 1,
  metas: [
    { id: "a", nome: "A", periodos: [{ de: "2026-12-01", ate: null }] },
    { id: "b", nome: "B", periodos: [{ de: "2026-12-03", ate: "2026-12-05" }] },
  ],
  marcas: { "2026-12-01": { a: marca }, "2026-12-03": { a: marca, b: marca }, "2026-12-04": { a: marca } },
};
test("soma dias virando o ano", () => assert.equal(c.somarDias("2026-12-31", 1), "2027-01-01"));
test("meta nova não altera dias antigos", () => {
  assert.equal(c.metasDoDia(estado, "2026-12-02").length, 1);
  assert.equal(c.metasDoDia(estado, "2026-12-03").length, 2);
  assert.equal(c.metasDoDia(estado, "2026-12-05").length, 1);
});
test("corrige até 7 dias atrás, nunca o futuro", () => {
  assert.equal(c.podeEditar("2026-12-21", "2026-12-28"), true);
  assert.equal(c.podeEditar("2026-12-20", "2026-12-28"), false);
  assert.equal(c.podeEditar("2026-12-29", "2026-12-28"), false);
});
test("conta feitas e total", () => assert.deepEqual(c.contar(estado, "2026-12-01", "2026-12-04", "2026-12-10"), { feitas: 4, total: 6, porcento: 67 }));
test("hoje sem marcar não conta como falha", () => assert.equal(c.contar(estado, "2026-12-04", "2026-12-04", "2026-12-04").total, 1));
test("sequência ignora hoje ainda não marcado", () => {
  assert.equal(c.sequenciaAtual(estado, "a", "2026-12-05"), 2);
  assert.equal(c.sequenciaAtual(estado, "a", "2026-12-06"), 0);
});
test("backup: aceita o válido e recusa o estragado", () => {
  assert.doesNotThrow(() => validar(gerarExemplo("2026-12-28")));
  assert.throws(() => validar({ versao: 1, metas: [{}], marcas: {} }));
  assert.throws(() => validar(null));
});
