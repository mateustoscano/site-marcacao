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
test("últimos 7 dias terminam em hoje e contam só as metas que valiam em cada dia", () => {
  const dias = c.ultimosDias(estado, "2026-12-07");
  assert.deepEqual(dias.map((d) => d.dia), ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07"]);
  assert.deepEqual(dias.map((d) => d.feitas), [1, 0, 2, 1, 0, 0, 0]);
  assert.deepEqual(dias.map((d) => d.total), [1, 1, 2, 2, 1, 1, 1]);
});
test("eixo do gráfico vai do maior número de metas até 0, sempre com números inteiros", () => {
  assert.deepEqual(c.marcasDoEixo(6), [6, 4, 2, 0]);
  assert.deepEqual(c.marcasDoEixo(10), [10, 8, 6, 4, 2, 0]);
  assert.deepEqual(c.marcasDoEixo(7), [7, 0]);
  assert.deepEqual(c.marcasDoEixo(1), [1, 0]);
  assert.deepEqual(c.marcasDoEixo(0), [1, 0]);
});

// Dias 1 a N de dezembro: "a" sempre cumprida, "b" só no dia 1 e "c", arquivada, nunca.
const comRegistros = (dias) => ({
  versao: 1,
  metas: [
    { id: "a", nome: "A", periodos: [{ de: "2026-12-01", ate: null }] },
    { id: "b", nome: "B", periodos: [{ de: "2026-12-01", ate: null }] },
    { id: "c", nome: "C", periodos: [{ de: "2026-12-01", ate: "2026-12-05" }] },
  ],
  marcas: Object.fromEntries(Array.from({ length: dias }, (_, i) => [`2026-12-0${i + 1}`, i ? { a: marca } : { a: marca, b: marca }])),
});
test("precisa de atenção: a meta ativa de menor porcentagem em 30 dias", () => {
  const { meta, porcento } = c.precisaDeAtencao(comRegistros(8), "2026-12-08");
  assert.equal(meta.id, "b");
  assert.equal(porcento, 14); // 1 de 7: hoje ainda não conta como falha
});
test("precisa de atenção só aparece com 7 dias de registros", () => {
  assert.equal(c.precisaDeAtencao(comRegistros(6), "2026-12-08"), null);
  assert.equal(c.precisaDeAtencao(comRegistros(7), "2026-12-08").meta.id, "b");
});
test("precisa de atenção não aponta meta com 100% nem criada hoje", () => {
  const dados = comRegistros(8);
  dados.metas = [dados.metas[0], { id: "n", nome: "Nova", periodos: [{ de: "2026-12-08", ate: null }] }];
  assert.equal(c.precisaDeAtencao(dados, "2026-12-08"), null);
});
test("links antigos levam à tela equivalente e link desconhecido abre o Início", () => {
  assert.deepEqual(c.telaDoLink("#hoje"), { tela: "linha-do-tempo", modo: "dia" });
  assert.deepEqual(c.telaDoLink("#mes"), { tela: "linha-do-tempo", modo: "mes" });
  assert.deepEqual(c.telaDoLink("#evolucao"), { tela: "inicio" });
  assert.deepEqual(c.telaDoLink("#metas"), { tela: "metas" });
  assert.deepEqual(c.telaDoLink("#linha-do-tempo"), { tela: "linha-do-tempo" });
  for (const link of ["", "#", "#nada", "#constructor"]) assert.deepEqual(c.telaDoLink(link), { tela: "inicio" });
});
test("semana vai de domingo a sábado, mesmo virando o ano", () => {
  const semana = ["2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"];
  for (const dia of ["2026-12-27", "2026-12-30", "2027-01-02"]) assert.deepEqual(c.semanaDe(dia), semana);
});
test("situação: cumprida, não cumprida ou em branco", () => {
  const situacao = (dia, id, hoje = "2026-12-10") => c.situacao(estado, dia, id, hoje);
  assert.equal(situacao("2026-12-03", "b"), "cumprida");
  assert.equal(situacao("2026-12-04", "b"), "não cumprida");
  assert.equal(situacao("2026-12-01", "b"), ""); // a meta ainda não valia
  assert.equal(situacao("2026-12-02", "a"), ""); // dia sem nenhuma marca
  assert.equal(situacao("2026-12-11", "a"), ""); // futuro
  assert.equal(situacao("2026-12-04", "b", "2026-12-04"), ""); // hoje ainda não acabou
});
test("planilha da semana soma por meta, por dia e no total", () => {
  const { dias, linhas, totais, total } = c.planilha(estado, "2026-12-03", "2026-12-10");
  assert.deepEqual([dias[0], dias[6]], ["2026-11-29", "2026-12-05"]);
  assert.deepEqual(linhas.map((l) => [l.meta.id, l.total]), [["a", 3], ["b", 1]]);
  assert.deepEqual(linhas[1].celulas, ["", "", "", "", "cumprida", "não cumprida", ""]);
  assert.deepEqual(totais, [0, 0, 1, 0, 2, 1, 0]);
  assert.equal(total, 4);
});
test("planilha só mostra metas que valiam em algum dia da semana", () => {
  assert.deepEqual(c.planilha(estado, "2026-12-08", "2026-12-10").linhas.map((l) => l.meta.id), ["a"]);
  assert.deepEqual(c.planilha(estado, "2026-11-20", "2026-12-10").linhas, []);
});
test("link do detalhe leva o id da meta", () => {
  assert.deepEqual(c.telaDoLink(c.linkDaMeta("id com espaço/#")), { tela: "meta", id: "id com espaço/#" });
  assert.deepEqual(c.telaDoLink("#meta/%"), { tela: "metas" }); // endereço estragado
});
test("12 semanas: blocos de 7 dias seguidos, e o último termina hoje", () => {
  const semanas = c.ultimasSemanas(estado, "2026-12-10");
  assert.equal(semanas.length, 12);
  assert.deepEqual([semanas[0].inicio, semanas[0].fim], ["2026-09-18", "2026-09-24"]);
  assert.deepEqual([semanas[11].inicio, semanas[11].fim], ["2026-12-04", "2026-12-10"]);
  for (let i = 1; i < 12; i++) assert.equal(semanas[i].inicio, c.somarDias(semanas[i - 1].fim, 1));
});
test("12 semanas: porcentagem de cada semana, sem contar o que falta hoje", () => {
  const semanas = c.ultimasSemanas(estado, "2026-12-10");
  // 27/11 a 3/12: "a" em 1, 2 e 3 (faltou dia 2) e "b" em 3.
  assert.deepEqual([semanas[10].feitas, semanas[10].total, semanas[10].porcento], [3, 4, 75]);
  // 4 a 10/12: "a" de 4 a 9 (só dia 4 feito) e "b" em 4 (não feita). Dia 10 é hoje.
  assert.deepEqual([semanas[11].feitas, semanas[11].total, semanas[11].porcento], [1, 7, 14]);
});
test("12 semanas: sem meta ativa não tem porcentagem; com meta e nada feito é 0%", () => {
  assert.equal(c.ultimasSemanas(estado, "2026-12-10")[9].porcento, null);
  assert.equal(c.ultimasSemanas(estado, "2026-12-20")[11].porcento, 0);
});
