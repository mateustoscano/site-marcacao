// Única parte do app que sabe ONDE os dados ficam.
// Hoje: localStorage (memória do navegador). Depois: Supabase (banco na nuvem).
// Na troca, só este arquivo deve mudar bastante.
import { paraTexto, somarDias } from "./calculos.js";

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
  const certo =
    objeto(valor) && valor.versao === 1 && Array.isArray(valor.metas) && objeto(valor.marcas) &&
    valor.metas.every(
      (m) =>
        objeto(m) && typeof m.id === "string" && typeof m.nome === "string" && Array.isArray(m.periodos) &&
        m.periodos.every((p) => objeto(p) && data(p.de) && (p.ate === null || data(p.ate)))
    ) &&
    Object.entries(valor.marcas).every(([dia, marcas]) => data(dia) && objeto(marcas));
  if (!certo) throw new Error("Formato de backup inválido");
  return valor;
}

export function carregar() {
  try {
    const texto = localStorage.getItem(CHAVE);
    return texto ? validar(JSON.parse(texto)) : estadoVazio();
  } catch (erro) {
    console.error("Não consegui ler os dados salvos", erro);
    // Guarda uma cópia do que não deu para ler, em vez de sobrescrever.
    try { localStorage.setItem(`${CHAVE}-com-erro`, localStorage.getItem(CHAVE)); } catch {}
    return estadoVazio();
  }
}

export function salvar(estado) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(estado));
    return true;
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
  const estado = estadoVazio();
  const inicio = somarDias(hoje, -83);
  let semente = 7;
  const sorteio = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  estado.metas = Object.keys(chances).map((nome, i) => ({ id: `ex${i}`, nome, periodos: [{ de: inicio, ate: null }] }));
  for (let n = 0; n < 84; n++) {
    const dia = somarDias(inicio, n);
    for (const meta of estado.metas) {
      if (sorteio() < chances[meta.nome] * (0.6 + n / 170)) (estado.marcas[dia] ??= {})[meta.id] = { em: null, depois: n % 13 === 0 };
    }
  }
  return estado;
}
