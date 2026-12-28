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

// Uma meta tem períodos ({de, ate}) porque pode ser arquivada e voltar depois.
// Assim, mudar as metas hoje não altera a conta dos dias antigos.
export function metasDoDia(estado, dia) {
  return estado.metas.filter(
    (meta) =>
      estaMarcada(estado, dia, meta.id) ||
      meta.periodos.some((p) => p.de <= dia && (!p.ate || dia < p.ate))
  );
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

// "cumprida", "não cumprida" ou "" (em branco): futuro, meta que não valia, hoje ainda não
// marcada ou dia sem nenhuma marca, em que provavelmente o app nem foi aberto.
export function situacao(estado, dia, id, hoje) {
  if (estaMarcada(estado, dia, id)) return "cumprida";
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

// Dias seguidos cumprindo uma meta, contando de hoje para trás.
export function sequenciaAtual(estado, id, hoje) {
  let dia = estaMarcada(estado, hoje, id) ? hoje : somarDias(hoje, -1);
  let dias = 0;
  while (estaMarcada(estado, dia, id)) {
    dias++;
    dia = somarDias(dia, -1);
  }
  return dias;
}
