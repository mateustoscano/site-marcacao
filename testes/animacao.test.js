import test from "node:test";
import assert from "node:assert/strict";
import { mudancaDoDia } from "../calculos.js";

// 2026-12-28 é segunda-feira.
const SEGUNDA = "2026-12-28";
const marca = { em: null, depois: false };
const meta = (id, dias) => ({ id, nome: id, periodos: [{ de: "2026-12-01", ate: null, ...(dias && { dias }) }] });
const com = (metas, ...marcadas) => ({
  versao: 1, metas,
  marcas: marcadas.length ? { [SEGUNDA]: Object.fromEntries(marcadas.map((id) => [id, marca])) } : {},
});
const duas = [meta("a"), meta("b")];

test("marcar uma de duas metas: subiu", () => assert.equal(mudancaDoDia(com(duas), com(duas, "a"), SEGUNDA), "subiu"));
test("marcar a última que faltava: completou", () => assert.equal(mudancaDoDia(com(duas, "a"), com(duas, "a", "b"), SEGUNDA), "completou"));
test("marcar a única meta do dia: completou", () => assert.equal(mudancaDoDia(com([meta("a")]), com([meta("a")], "a"), SEGUNDA), "completou"));
test("desmarcar: desceu, mesmo saindo de um dia completo", () => {
  assert.equal(mudancaDoDia(com(duas, "a", "b"), com(duas, "a"), SEGUNDA), "desceu");
  assert.equal(mudancaDoDia(com(duas, "a"), com(duas), SEGUNDA), "desceu");
});
test("desmarcar e marcar de novo completa outra vez", () => {
  const completo = com(duas, "a", "b"), falta = com(duas, "a");
  assert.equal(mudancaDoDia(completo, falta, SEGUNDA), "desceu");
  assert.equal(mudancaDoDia(falta, completo, SEGUNDA), "completou");
});
test("nada mudou no dia: vazio, mesmo se ele já estava completo", () => {
  assert.equal(mudancaDoDia(com(duas, "a", "b"), com(duas, "a", "b"), SEGUNDA), "");
  assert.equal(mudancaDoDia(com(duas), com(duas, "a"), "2026-12-27"), "");
});
test("dia sem metas: vazio, nunca completo", () => assert.equal(mudancaDoDia(com([]), com([]), SEGUNDA), ""));
test("dia só de folga: vazio, nunca completo", () => {
  const folga = [meta("a", [2])]; // só terça
  assert.equal(mudancaDoDia(com(folga), com(folga), SEGUNDA), "");
});
test("meta de folga não impede o dia de completar", () => {
  const metas = [meta("a"), meta("b", [2])];
  assert.equal(mudancaDoDia(com(metas), com(metas, "a"), SEGUNDA), "completou");
});
test("desmarcar uma marca feita em dia de folga: desceu, mesmo se o resto está completo", () => {
  const metas = [meta("a"), meta("b", [2])];
  assert.equal(mudancaDoDia(com(metas, "a", "b"), com(metas, "a"), SEGUNDA), "desceu");
});
