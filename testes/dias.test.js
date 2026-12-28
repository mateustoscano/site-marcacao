// Regra dos dias da semana: cada período da meta pode valer só em alguns dias.
import test from "node:test";
import assert from "node:assert/strict";
import * as c from "../calculos.js";
import { validar, gerarExemplo } from "../dados.js";

const marca = { em: null, depois: false };
const SEG_QUA_SEX = [1, 3, 5];
// Dezembro de 2026: dia 1 é terça; dias 7, 14, 21 e 28 são segundas.
const montar = (periodos, diasMarcados = [], id = "t") => ({
  versao: 1,
  metas: [{ id, nome: "Treinar", periodos }],
  marcas: Object.fromEntries(diasMarcados.map((d) => [`2026-12-${String(d).padStart(2, "0")}`, { [id]: marca }])),
});
const treino = (diasMarcados) => montar([{ de: "2026-12-01", ate: null, dias: SEG_QUA_SEX }], diasMarcados);

test("folga: a meta não aparece no dia nem entra no total", () => {
  const estado = treino([7, 9]);
  assert.equal(c.metasDoDia(estado, "2026-12-07").length, 1); // segunda
  assert.equal(c.metasDoDia(estado, "2026-12-08").length, 0); // terça
  assert.deepEqual(c.contar(estado, "2026-12-06", "2026-12-12", "2026-12-20"), { feitas: 2, total: 3, porcento: 67 });
});
test("folga com marca continua aparecendo e contando", () => {
  const estado = treino([7, 8]);
  assert.equal(c.metasDoDia(estado, "2026-12-08").length, 1);
  assert.deepEqual(c.contar(estado, "2026-12-08", "2026-12-08", "2026-12-20"), { feitas: 1, total: 1, porcento: 100 });
});
test("dado antigo, sem dias, vale todo dia", () => {
  const estado = montar([{ de: "2026-12-01", ate: null }], [5, 6, 7]);
  assert.equal(validar(estado), estado);
  for (const dia of c.semanaDe("2026-12-09")) assert.equal(c.metasDoDia(estado, dia).length, 1);
  assert.equal(c.sequenciaAtual(estado, "t", "2026-12-08"), 3);
  assert.deepEqual(c.diasDaMeta(estado.metas[0]), [0, 1, 2, 3, 4, 5, 6]);
});

test("sequência pula a folga: não soma nem quebra", () => {
  assert.equal(c.sequenciaAtual(treino([4, 7, 9, 11]), "t", "2026-12-12"), 4); // hoje é sábado, folga
  assert.equal(c.sequenciaAtual(treino([4, 9, 11]), "t", "2026-12-12"), 2); // faltou segunda, dia 7
});
test("sequência: hoje ainda não marcado não quebra, e marca em folga soma", () => {
  assert.equal(c.sequenciaAtual(treino([7, 9]), "t", "2026-12-11"), 2);
  assert.equal(c.sequenciaAtual(treino([7, 8, 9]), "t", "2026-12-09"), 3);
});
test("sequência: período arquivado quebra, mesmo em dia que seria folga", () => {
  const periodos = [{ de: "2026-12-01", ate: "2026-12-05", dias: SEG_QUA_SEX }, { de: "2026-12-07", ate: null, dias: SEG_QUA_SEX }];
  assert.equal(c.sequenciaAtual(montar(periodos, [2, 4, 7, 9]), "t", "2026-12-09"), 2);
});
test("sequência: a busca para trás sempre termina", { timeout: 5000 }, () => {
  assert.equal(c.sequenciaAtual(treino([]), "t", "2026-12-28"), 0);
  assert.equal(c.sequenciaAtual(montar([{ de: "0001-01-01", ate: null, dias: [2] }]), "t", "2026-12-28"), 0);
  assert.equal(c.sequenciaAtual(montar([{ de: "2026-12-26", ate: null, dias: [3] }]), "t", "2026-12-28"), 0); // só houve folga
  assert.equal(c.sequenciaAtual(montar([]), "t", "2026-12-28"), 0);
  assert.equal(c.sequenciaAtual(treino([7]), "não existe", "2026-12-28"), 0);
});

test("mudar os dias fecha o período hoje e não altera o passado", () => {
  const antes = montar([{ de: "2026-12-01", ate: null }], [1, 2, 3, 5]);
  const periodos = c.mudarDias(antes.metas[0].periodos, [5, 1, 3], "2026-12-09");
  assert.deepEqual(periodos, [{ de: "2026-12-01", ate: "2026-12-09" }, { de: "2026-12-09", ate: null, dias: SEG_QUA_SEX }]);
  assert.deepEqual(antes.metas[0].periodos, [{ de: "2026-12-01", ate: null }]); // não mexe no original
  const depois = { ...antes, metas: [{ ...antes.metas[0], periodos }] };
  const passado = (estado) => c.contar(estado, "2026-12-01", "2026-12-08", "2026-12-20");
  assert.deepEqual(passado(depois), passado(antes));
  assert.equal(c.metasDoDia(depois, "2026-12-09").length, 1); // quarta, já no período novo
  assert.equal(c.metasDoDia(depois, "2026-12-10").length, 0);
});
test("mudar os dias não quebra a sequência", () => {
  const estado = montar([{ de: "2026-12-01", ate: null }], [5, 6, 7, 8]);
  estado.metas[0].periodos = c.mudarDias(estado.metas[0].periodos, SEG_QUA_SEX, "2026-12-08");
  assert.equal(c.sequenciaAtual(estado, "t", "2026-12-10"), 0); // faltou quarta, dia 9
  assert.equal(c.sequenciaAtual(estado, "t", "2026-12-09"), 4);
});
test("período que começou hoje só troca os dias; dias iguais não mudam nada", () => {
  const periodos = [{ de: "2026-12-09", ate: null, dias: [1] }];
  assert.deepEqual(c.mudarDias(periodos, [2], "2026-12-09"), [{ de: "2026-12-09", ate: null, dias: [2] }]);
  assert.deepEqual(c.mudarDias(periodos, [1], "2026-12-20"), periodos);
  assert.deepEqual(c.mudarDias(periodos, [6, 5, 4, 3, 2, 1, 0], "2026-12-09"), [{ de: "2026-12-09", ate: null }]); // todo dia fica sem "dias"
});
test("meta arquivada não ganha período novo ao mudar os dias", () => {
  const periodos = [{ de: "2026-12-01", ate: "2026-12-05" }];
  assert.deepEqual(c.mudarDias(periodos, [1], "2026-12-09"), periodos);
});

test("situação: folga é diferente de falha e de dia futuro", () => {
  const estado = treino([7]);
  estado.metas.push({ id: "x", nome: "X", periodos: [{ de: "2026-12-01", ate: null }] });
  for (const d of ["2026-12-08", "2026-12-09"]) estado.marcas[d] = { x: marca };
  const situacao = (dia) => c.situacao(estado, dia, "t", "2026-12-10");
  assert.equal(situacao("2026-12-08"), "folga");
  assert.equal(situacao("2026-12-09"), "não cumprida");
  assert.equal(situacao("2026-12-10"), "folga"); // hoje, quinta
  assert.equal(situacao("2026-12-12"), ""); // folga, mas no futuro
  assert.equal(situacao("2026-11-24"), ""); // antes de a meta existir
});
test("dia de folga: há metas, mas nenhuma vale nele", () => {
  assert.equal(c.diaDeFolga(treino([]), "2026-12-08"), true);
  assert.equal(c.diaDeFolga(treino([]), "2026-12-07"), false);
  assert.equal(c.diaDeFolga(treino([8]), "2026-12-08"), false); // marcada na folga
  assert.equal(c.diaDeFolga(treino([]), "2026-11-24"), false); // a meta ainda não existia
});
test("texto dos dias", () => {
  assert.equal(c.textoDosDias([0, 1, 2, 3, 4, 5, 6]), "todo dia");
  assert.equal(c.textoDosDias([1, 2, 3, 4, 5]), "seg a sex");
  assert.equal(c.textoDosDias(SEG_QUA_SEX), "seg, qua, sex");
});

test("backup: aceita dias válidos e recusa os inválidos", () => {
  const com = (dias) => montar([{ de: "2026-12-01", ate: null, dias }]);
  for (const dias of [[0], [6, 0], [0, 1, 2, 3, 4, 5, 6]]) assert.doesNotThrow(() => validar(com(dias)), JSON.stringify(dias));
  for (const dias of [[], [1, 1], [7], [-1], [1.5], ["1"], [null], null, "1", 3, { 0: 1 }]) assert.throws(() => validar(com(dias)), JSON.stringify(dias));
});
test("exemplo tem treino em dias específicos, marcado só neles", () => {
  const exemplo = validar(gerarExemplo("2026-12-28"));
  const { id } = exemplo.metas.find((m) => m.nome === "Treinar");
  assert.deepEqual(c.diasDaMeta(exemplo.metas.find((m) => m.id === id)), SEG_QUA_SEX);
  const marcados = Object.keys(exemplo.marcas).filter((dia) => c.estaMarcada(exemplo, dia, id));
  assert.ok(marcados.length > 0);
  for (const dia of marcados) assert.ok(SEG_QUA_SEX.includes(c.paraData(dia).getDay()), dia);
});
