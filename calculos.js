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
