// Regras do app. Só funções puras: recebem dados e devolvem resultado,
// sem mexer na tela nem salvar nada. Por isso são fáceis de testar.

export const DIAS_PARA_CORRIGIR = 7;
export const MAX_METAS = 10;

// Datas são textos "AAAA-MM-DD" no horário local. Esse formato permite comparar com < e >.
export function paraTexto(data) {
  const doisDigitos = (n) => String(n).padStart(2, "0");
  return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}`;
}

export function paraData(texto) {
  const [ano, mes, dia] = texto.split("-").map(Number);
  return new Date(ano, mes - 1, dia, 12); // meio-dia evita erro de fuso horário
}

export function somarDias(texto, quantidade) {
  const data = paraData(texto);
  data.setDate(data.getDate() + quantidade);
  return paraTexto(data);
}

export function estaMarcada(estado, dia, id) {
  return Boolean(estado.marcas[dia]?.[id]);
}

// Uma meta tem períodos ({de, ate, dias}) porque pode ser arquivada, voltar depois ou mudar
// de dias. Assim, mudar as metas hoje não altera a conta dos dias antigos.
// "dias" são os dias da semana em que ela vale, de 0 (domingo) a 6 (sábado). Sem "dias", vale todo dia.
export const DIAS_DA_SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const TODO_DIA = [0, 1, 2, 3, 4, 5, 6];

const noPeriodo = (p, dia) => p.de <= dia && (!p.ate || dia < p.ate);
const valeEm = (p, dia) => noPeriodo(p, dia) && (!p.dias || p.dias.includes(paraData(dia).getDay()));

// Folga: a meta existe nesse dia, mas não vale no dia da semana. Arquivada não é folga.
const ehFolga = (meta, dia) => meta.periodos.some((p) => noPeriodo(p, dia)) && !meta.periodos.some((p) => valeEm(p, dia));

// Metas que contam no dia. Uma marca já feita sempre conta, mesmo em dia de folga.
export function metasDoDia(estado, dia) {
  return estado.metas.filter((meta) => estaMarcada(estado, dia, meta.id) || meta.periodos.some((p) => valeEm(p, dia)));
}

// Dia sem nada para fazer porque todas as metas que existiam estavam de folga.
export function diaDeFolga(estado, dia) {
  return !metasDoDia(estado, dia).length && estado.metas.some((meta) => ehFolga(meta, dia));
}

export const diasDaMeta = (meta) => meta.periodos.at(-1)?.dias ?? TODO_DIA;

export function textoDosDias(dias) {
  if (dias.length === 7) return "todo dia";
  const ordem = [...dias].sort();
  return ordem.join() === "1,2,3,4,5" ? "seg a sex" : ordem.map((d) => DIAS_DA_SEMANA[d]).join(", ");
}

// Todo dia fica sem "dias", igual aos dados antigos.
export function novoPeriodo(de, dias) {
  return dias.length === 7 ? { de, ate: null } : { de, ate: null, dias: [...dias].sort() };
}

// Devolve os períodos com os dias novos valendo a partir de hoje. O passado não muda.
export function mudarDias(periodos, dias, hoje) {
  const atual = periodos.find((p) => !p.ate);
  if (!atual || textoDosDias(atual.dias ?? TODO_DIA) === textoDosDias(dias)) return periodos;
  const outros = periodos.filter((p) => p !== atual);
  if (atual.de >= hoje) return [...outros, novoPeriodo(atual.de, dias)];
  return [...outros, { ...atual, ate: hoje }, novoPeriodo(hoje, dias)];
}

export function podeEditar(dia, hoje) {
  return dia <= hoje && dia >= somarDias(hoje, -DIAS_PARA_CORRIGIR);
}

// Marca ou desmarca uma meta e devolve as marcas novas, sem alterar as recebidas.
// "dia" é o que estava na tela no toque. Se a data já virou, a marca conta como "depois".
export function alternarMarca(marcas, dia, id, hoje, em) {
  const { [dia]: marcasDoDia = {}, ...outrosDias } = marcas;
  const { [id]: marcada, ...outrasMetas } = marcasDoDia;
  const novas = marcada ? outrasMetas : { ...outrasMetas, [id]: { em, depois: dia < hoje } };
  return Object.keys(novas).length ? { ...outrosDias, [dia]: novas } : outrosDias;
}

// Conta metas feitas e possíveis entre dois dias (inclusive).
// O que ainda não foi marcado hoje não conta como falha: o dia não acabou.
export function contar(estado, inicio, fim, hoje, id = null) {
  let feitas = 0;
  let total = 0;
  for (let dia = inicio; dia <= fim && dia <= hoje; dia = somarDias(dia, 1)) {
    for (const meta of metasDoDia(estado, dia)) {
      if (id && meta.id !== id) continue;
      const feita = estaMarcada(estado, dia, meta.id);
      if (feita) feitas++;
      if (feita || dia !== hoje) total++;
    }
  }
  return { feitas, total, porcento: total ? Math.round((feitas / total) * 100) : null };
}

// Tamanho dos dados, para a pessoa saber o que será substituído. Inclui metas arquivadas.
export function resumir(estado) {
  const dias = Object.values(estado.marcas).filter((marcas) => Object.keys(marcas).length);
  return { metas: estado.metas.length, dias: dias.length };
}

// Quantas metas foram cumpridas em cada um dos últimos dias. Hoje é o último da lista.
export function ultimosDias(estado, hoje, quantos = 7) {
  return Array.from({ length: quantos }, (_, i) => {
    const dia = somarDias(hoje, i - quantos + 1);
    const metas = metasDoDia(estado, dia);
    return { dia, feitas: metas.filter((m) => estaMarcada(estado, dia, m.id)).length, total: metas.length };
  });
}

// O que aconteceu com o dia entre dois estados, para a animação do gráfico: "subiu", "desceu",
// "completou" (a marca que fez todas as metas do dia ficarem cumpridas) ou "" se nada mudou.
export function mudancaDoDia(antes, depois, dia) {
  const [{ feitas: tinha }] = ultimosDias(antes, dia, 1);
  const [{ feitas, total }] = ultimosDias(depois, dia, 1);
  if (feitas === tinha) return "";
  if (feitas < tinha) return "desceu";
  return feitas === total ? "completou" : "subiu";
}

// Conta de cada uma das últimas semanas. São blocos de 7 dias, e o último termina hoje.
// "porcento" é null na semana em que nenhuma meta valia.
export function ultimasSemanas(estado, hoje, quantas = 12) {
  return Array.from({ length: quantas }, (_, i) => {
    const fim = somarDias(hoje, -7 * (quantas - 1 - i));
    const inicio = somarDias(fim, -6);
    return { inicio, fim, ...contar(estado, inicio, fim, hoje) };
  });
}

// Os 7 dias da semana de "dia", de domingo a sábado.
export function semanaDe(dia) {
  const domingo = somarDias(dia, -paraData(dia).getDay());
  return Array.from({ length: 7 }, (_, i) => somarDias(domingo, i));
}

// "cumprida", "não cumprida", "folga" ou "" (em branco): futuro, meta que não existia, hoje ainda
// não marcada ou dia sem nenhuma marca, em que provavelmente o app nem foi aberto.
export function situacao(estado, dia, id, hoje) {
  if (estaMarcada(estado, dia, id)) return "cumprida";
  if (dia <= hoje && estado.metas.some((m) => m.id === id && ehFolga(m, dia))) return "folga";
  const metas = metasDoDia(estado, dia);
  const valia = metas.some((m) => m.id === id);
  const temMarca = metas.some((m) => estaMarcada(estado, dia, m.id));
  return valia && temMarca && dia < hoje ? "não cumprida" : "";
}

// Semana de "dia" em linhas (metas) e colunas (dias), com os totais.
export function planilha(estado, dia, hoje) {
  const dias = semanaDe(dia);
  const linhas = estado.metas
    .filter((meta) => dias.some((d) => metasDoDia(estado, d).includes(meta)))
    .map((meta) => {
      const celulas = dias.map((d) => situacao(estado, d, meta.id, hoje));
      return { meta, celulas, total: celulas.filter((s) => s === "cumprida").length };
    });
  const totais = dias.map((_, i) => linhas.filter((l) => l.celulas[i] === "cumprida").length);
  return { dias, linhas, totais, total: totais.reduce((a, b) => a + b, 0) };
}

// Números do eixo Y, de cima para baixo. O passo divide o maior número, para as linhas
// ficarem na mesma distância, e nunca passa de 5 intervalos. Ex.: 6 vira 6, 4, 2, 0.
export function marcasDoEixo(maior) {
  const topo = Math.max(maior, 1);
  let passo = 1;
  while (topo % passo || topo / passo > 5) passo++;
  return Array.from({ length: topo / passo + 1 }, (_, i) => topo - i * passo);
}

export const metasAtivas = (estado) => estado.metas.filter((m) => m.periodos.some((p) => !p.ate));

// A meta ativa com a menor porcentagem em 30 dias, ou null se ainda há poucos
// registros (menos de 7 dias com alguma marca) ou se todas estão em 100%.
export function precisaDeAtencao(estado, hoje) {
  if (resumir(estado).dias < 7) return null;
  const inicio = somarDias(hoje, -29);
  const [pior] = metasAtivas(estado)
    .map((meta) => ({ meta, porcento: contar(estado, inicio, hoje, hoje, meta.id).porcento }))
    .filter((m) => m.porcento !== null && m.porcento < 100)
    .sort((a, b) => a.porcento - b.porcento);
  return pior ?? null;
}

// Tela de cada link. Os três últimos são da versão antiga, e "modo" é a aba da Linha do tempo.
const LINKS = new Map([
  ["#inicio", { tela: "inicio" }],
  ["#linha-do-tempo", { tela: "linha-do-tempo" }],
  ["#metas", { tela: "metas" }],
  ["#ajustes", { tela: "ajustes" }],
  ["#hoje", { tela: "linha-do-tempo", modo: "dia" }],
  ["#mes", { tela: "linha-do-tempo", modo: "mes" }],
  ["#evolucao", { tela: "inicio" }],
]);
export const linkDaMeta = (id) => `#meta/${encodeURIComponent(id)}`;

export function telaDoLink(link) {
  if (link.startsWith("#meta/")) {
    try { return { tela: "meta", id: decodeURIComponent(link.slice(6)) }; }
    catch { return LINKS.get("#metas"); }
  }
  return LINKS.get(link) ?? LINKS.get("#inicio");
}

// Vezes seguidas cumprindo uma meta, contando de hoje para trás. A folga não soma nem quebra,
// e hoje ainda não marcado também não quebra. Dia com a meta arquivada quebra.
// A busca sempre termina: ela só passa por dia marcado ou de folga. As marcas têm fim, toda
// semana de um período tem ao menos um dia que vale, e antes do primeiro período não há folga.
export function sequenciaAtual(estado, id, hoje) {
  const meta = estado.metas.find((m) => m.id === id);
  if (!meta) return 0;
  let vezes = 0;
  for (let dia = hoje; ; dia = somarDias(dia, -1)) {
    if (estaMarcada(estado, dia, id)) vezes++;
    else if (dia !== hoje && !ehFolga(meta, dia)) return vezes;
  }
}
