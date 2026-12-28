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
test("toque depois da meia-noite marca o dia que estava na tela, como depois", () => {
  const marcas = c.alternarMarca({}, "2026-12-28", "a", "2026-12-29", "2026-12-29T03:01:00.000Z");
  assert.deepEqual(marcas, { "2026-12-28": { a: { em: "2026-12-29T03:01:00.000Z", depois: true } } });
});
test("toque no próprio dia não conta como depois", () => {
  assert.equal(c.alternarMarca({}, "2026-12-28", "a", "2026-12-28", "x")["2026-12-28"].a.depois, false);
});
test("segundo toque desmarca só aquela meta e não deixa dia vazio", () => {
  const duas = { "2026-12-28": { a: marca, b: marca } };
  const uma = c.alternarMarca(duas, "2026-12-28", "a", "2026-12-28", "x");
  assert.deepEqual(uma, { "2026-12-28": { b: marca } });
  assert.deepEqual(c.alternarMarca(uma, "2026-12-28", "b", "2026-12-28", "x"), {});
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
test("resume metas (inclusive arquivadas) e dias com alguma marca", () => {
  assert.deepEqual(c.resumir(estado), { metas: 2, dias: 3 });
  assert.deepEqual(c.resumir({ metas: [], marcas: { "2026-12-01": {} } }), { metas: 0, dias: 0 });
});
