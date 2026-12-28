// Única parte do app que sabe ONDE os dados ficam.
// Hoje: localStorage (memória do navegador). Depois: Supabase (banco na nuvem).
// Na troca, só este arquivo deve mudar bastante.
import { metasDoDia, novoPeriodo, paraTexto, somarDias } from "./calculos.js";

const CHAVE = "marcacao-v1";
const CHAVE_ANTERIOR = `${CHAVE}-antes-de-restaurar`;

export const estadoVazio = () => ({ versao: 1, metas: [], marcas: {} });

export function novoId() {
  return globalThis.crypto?.randomUUID?.() ?? `m${Date.now()}${Math.random().toString(36).slice(2)}`;
}

// Confere o formato antes de aceitar, para um backup estragado não quebrar o app.
export function validar(valor) {
  const objeto = (x) => x && typeof x === "object" && !Array.isArray(x);
  const data = (x) => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x);
  // Sem "dias" (dados antigos), a meta vale todo dia.
  const diasDaSemana = (x) =>
    x === undefined ||
    (Array.isArray(x) && x.length > 0 && new Set(x).size === x.length && x.every((d) => Number.isInteger(d) && d >= 0 && d <= 6));
  const certo =
    objeto(valor) && valor.versao === 1 && Array.isArray(valor.metas) && objeto(valor.marcas) &&
    valor.metas.every(
      (m) =>
        objeto(m) && typeof m.id === "string" && typeof m.nome === "string" && Array.isArray(m.periodos) &&
        m.periodos.every((p) => objeto(p) && data(p.de) && (p.ate === null || data(p.ate)) && diasDaSemana(p.dias))
    ) &&
    Object.entries(valor.marcas).every(([dia, marcas]) => data(dia) && objeto(marcas));
  if (!certo) throw new Error("Formato de backup inválido");
  return valor;
}

// Original ilegível que não coube em uma cópia. Enquanto existir, salvar() não grava por cima dele.
let originalSemCopia = null;
// O que esta aba leu ou salvou por último, para perceber quando outra aba salvou.
let ultimoTexto = null;

// Devolve o estado e o problema na leitura: null, "guardado" (há cópia do original) ou "sem cópia".
export function carregar() {
  let texto = null;
  originalSemCopia = null;
  try {
    texto = ultimoTexto = localStorage.getItem(CHAVE);
    return { estado: texto ? validar(JSON.parse(texto)) : estadoVazio(), problema: null };
  } catch (erro) {
    console.error("Não consegui ler os dados salvos", erro);
    if (texto === null) return { estado: estadoVazio(), problema: null }; // navegador sem localStorage
    if (guardarIlegivel(texto)) return { estado: estadoVazio(), problema: "guardado" };
    originalSemCopia = texto;
    return { estado: estadoVazio(), problema: "sem cópia" };
  }
}

// Cada conteúdo ilegível tem uma chave só dele: -com-erro, -com-erro-2, -com-erro-3...
const chaveIlegivel = (n) => `${CHAVE}-com-erro${n > 1 ? `-${n}` : ""}`;

function copiasIlegiveis() {
  const copias = [];
  for (let copia; (copia = localStorage.getItem(chaveIlegivel(copias.length + 1))) !== null; ) copias.push(copia);
  return copias;
}

// Usa sempre uma chave livre, para nunca sobrescrever uma cópia já guardada.
function guardarIlegivel(texto) {
  try {
    const copias = copiasIlegiveis();
    if (!copias.includes(texto)) localStorage.setItem(chaveIlegivel(copias.length + 1), texto);
    return true;
  } catch {
    return false;
  }
}

// Todos os conteúdos originais que não deu para ler, para a pessoa poder copiar.
export function ilegiveis() {
  try {
    return [...copiasIlegiveis(), ...(originalSemCopia === null ? [] : [originalSemCopia])];
  } catch {
    return [];
  }
}

export function salvar(estado) {
  if (originalSemCopia !== null) return false;
  try {
    const texto = JSON.stringify(estado);
    localStorage.setItem(CHAVE, texto);
    ultimoTexto = texto;
    return true;
  } catch {
    return false;
  }
}

// Sem nada salvo (dados apagados do navegador), devolve false: a aba aberta ainda tem a última cópia.
export function mudouEmOutraAba() {
  try {
    const texto = localStorage.getItem(CHAVE);
    return texto !== null && texto !== ultimoTexto;
  } catch {
    return false;
  }
}

// Salva "novo" no lugar de "atual" e guarda "atual" como cópia. Se algo falhar, nada muda.
// Desfazer é a mesma troca ao contrário, por isso também não perde nada.
export function trocar(atual, novo) {
  let copiaVelha;
  try {
    copiaVelha = localStorage.getItem(CHAVE_ANTERIOR);
    localStorage.setItem(CHAVE_ANTERIOR, JSON.stringify(atual));
  } catch {
    return false;
  }
  if (salvar(novo)) return true;
  if (copiaVelha === null) localStorage.removeItem(CHAVE_ANTERIOR);
  else localStorage.setItem(CHAVE_ANTERIOR, copiaVelha);
  return false;
}

// Os dados de antes da última troca, ou null se não houver.
export function copiaAnterior() {
  try {
    return validar(JSON.parse(localStorage.getItem(CHAVE_ANTERIOR)));
  } catch {
    return null;
  }
}

// Dados inventados, só para mostrar os gráficos cheios. Nunca são salvos.
export function gerarExemplo(hoje = paraTexto(new Date())) {
  const chances = { "Estudar 1 hora": 0.8, "Treinar": 0.55, "Ler 10 páginas": 0.65, "Dormir antes da meia-noite": 0.4, "Beber 2 L de água": 0.75 };
  const diasDeTreino = [1, 3, 5]; // segunda, quarta e sexta
  const estado = estadoVazio();
  const inicio = somarDias(hoje, -83);
  let semente = 7;
  const sorteio = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  estado.metas = Object.keys(chances).map((nome, i) => ({ id: `ex${i}`, nome, periodos: [novoPeriodo(inicio, nome === "Treinar" ? diasDeTreino : [0, 1, 2, 3, 4, 5, 6])] }));
  for (let n = 0; n < 84; n++) {
    const dia = somarDias(inicio, n);
    for (const meta of metasDoDia(estado, dia)) {
      if (sorteio() < chances[meta.nome] * (0.6 + n / 170)) (estado.marcas[dia] ??= {})[meta.id] = { em: null, depois: n % 13 === 0 };
    }
  }
  return estado;
}
