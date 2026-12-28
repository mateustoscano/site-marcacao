// Tela e cliques. As contas ficam em calculos.js e o armazenamento em dados.js.
import * as c from "./calculos.js";
import * as dados from "./dados.js";

const $ = (seletor) => document.querySelector(seletor);
const tela = $("#tela");
const editor = $("#editor");
const SUGESTOES = ["Estudar 1 hora", "Treinar", "Dormir antes da meia-noite", "Ler 10 páginas"];
const CERTO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l6 6L21 4"/></svg>';
const ERRADO = '<svg class="x" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';

let { estado, problema } = dados.carregar(); // problema: os dados salvos não puderam ser lidos
let exemplo = false;
let hoje = c.paraTexto(new Date());
let diaAberto = hoje;
let mesAberto = hoje.slice(0, 7);
let filtro = ""; // id da meta escolhida na tela Mês; vazio = todas
let editando = null;
let recado = "";
let backup = { texto: "", novo: null, aviso: "" }; // texto colado e, enquanto espera a confirmação, os dados dele

// Todo texto digitado passa por aqui antes de virar HTML (evita ataque XSS:
// alguém escrever código no nome da meta e o navegador executar).
const seguro = (texto) => String(texto).replace(/[&<>"']/g, (l) => `&#${l.charCodeAt(0)};`);
const formatar = (dia, opcoes) => c.paraData(dia).toLocaleDateString("pt-BR", opcoes);
const maiuscula = (t) => t[0].toUpperCase() + t.slice(1);
const tamanho = (dadosContados) => {
  const { metas, dias } = c.resumir(dadosContados);
  return `${metas} ${metas === 1 ? "meta" : "metas"} e ${dias} ${dias === 1 ? "dia marcado" : "dias marcados"}`;
};
const ativas = () => estado.metas.filter((m) => m.periodos.some((p) => !p.ate));

function gravar(mensagem = "") {
  recado = mensagem;
  if (!exemplo && !dados.salvar(estado)) recado = "Não consegui salvar neste aparelho. Copie o backup em Metas antes de fechar.";
  desenhar();
}

// ---------- Telas ----------
function telaDia() {
  const metas = c.metasDoDia(estado, diaAberto);
  const feitas = metas.filter((m) => c.estaMarcada(estado, diaAberto, m.id)).length;
  const editavel = c.podeEditar(diaAberto, hoje);
  const nomes = { [hoje]: "Hoje", [c.somarDias(hoje, -1)]: "Ontem", [c.somarDias(hoje, -2)]: "Anteontem" };
  const semana = maiuscula(formatar(diaAberto, { weekday: "long" }));

  if (!estado.metas.length) return `
    <h1>O que você quer cumprir todo dia?</h1>
    <p>Crie suas metas e marque só quando cumprir de verdade. Meta de 7 horas e fez 5? Não marca.</p>
    ${formularioNova()}
    <div class="opcoes">${SUGESTOES.map((s) => `<button data-acao="sugestao" data-nome="${s}">${s}</button>`).join("")}</div>
    <h2>Quer ver como fica com o tempo?</h2>
    <button data-acao="exemplo">Abrir com dados de exemplo</button>`;

  return `
    <div class="topo">
      <button data-acao="dia" data-n="-1" aria-label="Dia anterior">‹</button>
      <div><h1>${nomes[diaAberto] ?? semana}</h1><span>${formatar(diaAberto, { weekday: nomes[diaAberto] ? "long" : undefined, day: "numeric", month: "long" })}</span></div>
      <button data-acao="dia" data-n="1" aria-label="Próximo dia" ${diaAberto >= hoje ? "disabled" : ""}>›</button>
    </div>
    ${metas.length ? `<div class="placar"><b>${feitas}</b> de ${metas.length} cumpridas</div>
    <ul class="lista">${metas.map((m) => {
      const marca = estado.marcas[diaAberto]?.[m.id];
      return `<li><button class="meta" id="meta-${seguro(m.id)}" data-acao="marcar" data-id="${seguro(m.id)}" aria-pressed="${Boolean(marca)}" ${editavel ? "" : "disabled"}>
        <span class="caixa">${CERTO}</span><span>${seguro(m.nome)}</span><small>${marca?.depois ? "marcada depois" : ""}</small></button></li>`;
    }).join("")}</ul>` : `<p>Nenhuma meta valia neste dia.</p>`}
    ${editavel ? "" : `<p class="dica">Só dá para corrigir até ${c.DIAS_PARA_CORRIGIR} dias atrás.</p>`}
    ${diaAberto === hoje ? "" : `<p><button data-acao="voltar-hoje">Voltar para hoje</button></p>`}`;
}

function telaMes() {
  const [ano, mes] = mesAberto.split("-").map(Number);
  const primeiro = new Date(ano, mes - 1, 1, 12);
  const quantos = new Date(ano, mes, 0).getDate();
  if (!estado.metas.some((m) => m.id === filtro)) filtro = "";
  const celulas = Array.from({ length: quantos }, (_, i) => {
    const dia = `${mesAberto}-${String(i + 1).padStart(2, "0")}`;
    const metas = c.metasDoDia(estado, dia);
    const feitas = metas.filter((m) => c.estaMarcada(estado, dia, m.id)).length;
    let desenho = "", descricao = `${feitas} de ${metas.length} cumpridas`, nivel = metas.length ? (feitas / metas.length) * 100 : 0;
    if (filtro) {
      nivel = 0;
      const feita = c.estaMarcada(estado, dia, filtro);
      const valia = metas.some((m) => m.id === filtro);
      descricao = feita ? "cumprida" : valia ? "não marcada" : "não valia";
      // Dia sem nenhuma marcação fica em branco: provavelmente o app nem foi aberto.
      if (feita) desenho = CERTO;
      else if (valia && feitas && dia < hoje) desenho = ERRADO;
    }
    return `<button class="dia ${dia === hoje ? "hoje" : ""} ${filtro ? "marca" : ""}" style="--p:${nivel}%" data-acao="abrir-dia" data-dia="${dia}" ${dia > hoje ? "disabled" : ""} aria-label="${formatar(dia, { day: "numeric", month: "long" })}: ${descricao}">${i + 1}${desenho}</button>`;
  }).join("");
  const conta = c.contar(estado, `${mesAberto}-01`, `${mesAberto}-${quantos}`, hoje, filtro || null);
  return `
    <div class="topo">
      <button data-acao="mes" data-n="-1" aria-label="Mês anterior">‹</button>
      <div><h1>${maiuscula(primeiro.toLocaleDateString("pt-BR", { month: "long" }))}</h1><span>${ano}</span></div>
      <button data-acao="mes" data-n="1" aria-label="Próximo mês" ${mesAberto >= hoje.slice(0, 7) ? "disabled" : ""}>›</button>
    </div>
    <h2>${conta.porcento === null ? "Sem registros neste mês" : `${conta.porcento}% cumprido (${conta.feitas} de ${conta.total})`}</h2>
    <label for="filtro">Mostrar</label>
    <select id="filtro"><option value="">Todas as metas</option>${estado.metas.map((m) => `<option value="${seguro(m.id)}" ${m.id === filtro ? "selected" : ""}>${seguro(m.nome)}</option>`).join("")}</select>
    <div class="semana">${["dom", "seg", "ter", "qua", "qui", "sex", "sáb"].map((d) => `<span>${d}</span>`).join("")}${"<span></span>".repeat(primeiro.getDay())}${celulas}</div>
    <p class="dica">${filtro ? "Em branco: dia sem nenhuma marcação." : "Quanto mais cheio o quadrado, mais metas cumpridas."} Toque em um dia para abrir.</p>`;
}

function telaEvolucao() {
  if (!Object.keys(estado.marcas).length) return `<h1>Evolução</h1><p>Seus gráficos aparecem aqui depois da primeira marcação.</p><p><button data-acao="exemplo">Ver com dados de exemplo</button></p>`;
  const inicio = c.somarDias(hoje, -29);
  const agora = c.contar(estado, inicio, hoje, hoje);
  const antes = c.contar(estado, c.somarDias(hoje, -59), c.somarDias(hoje, -30), hoje);
  const total = Object.values(estado.marcas).reduce((soma, dia) => soma + Object.keys(dia).length, 0);
  const diferenca = antes.total && agora.total ? agora.porcento - antes.porcento : null;
  const semanas = Array.from({ length: 12 }, (_, i) => {
    const fim = c.somarDias(hoje, -7 * (11 - i));
    return { fim, ...c.contar(estado, c.somarDias(fim, -6), fim, hoje) };
  });
  const porMeta = ativas()
    .map((m) => ({ ...m, ...c.contar(estado, inicio, hoje, hoje, m.id), seguidos: c.sequenciaAtual(estado, m.id, hoje) }))
    .sort((a, b) => (b.porcento ?? -1) - (a.porcento ?? -1));
  return `
    <h1>Evolução</h1>
    <div class="numeros">
      <div><b>${agora.porcento ?? 0}%</b>cumprido em 30 dias</div>
      <div><b>${diferenca === null ? "–" : (diferenca > 0 ? "+" : "") + diferenca}</b>${diferenca === null ? "sem 30 dias anteriores" : "pontos contra os 30 dias anteriores"}</div>
      <div><b>${total}</b>metas cumpridas no total</div>
    </div>
    <h2>Porcentagem cumprida por semana</h2>
    <div class="barras">${semanas.map((s) => `<div>${s.porcento === null ? "" : `${s.porcento}<i style="height:${s.porcento * 0.85}%"></i>`}</div>`).join("")}</div>
    <div class="eixo"><span>até ${formatar(semanas[0].fim, { day: "numeric", month: "short" })}</span><span>últimos 7 dias</span></div>
    <h2>Cada meta nos últimos 30 dias</h2>
    ${porMeta.map((m) => `<div class="linha"><p><span>${seguro(m.nome)}</span><b>${m.porcento === null ? "–" : m.porcento + "%"}</b></p><div class="trilho"><i style="width:${m.porcento ?? 0}%"></i></div><span class="dica">${m.seguidos === 1 ? "1 dia seguido" : `${m.seguidos} dias seguidos`}</span></div>`).join("")}
    <p class="dica">Dia que você esqueceu de marcar conta como não cumprido. Hoje só conta o que já foi marcado.</p>`;
}

function formularioNova() {
  return `<form class="nova" id="form-nova" autocomplete="off"><input id="nome-nova" maxlength="60" required placeholder="Ex.: Estudar 7 horas" aria-label="Nome da nova meta"><button class="cheio">Criar</button></form>`;
}

function telaMetas() {
  const lista = ativas();
  const arquivadas = estado.metas.filter((m) => !lista.includes(m));
  return `
    <h1>Metas</h1>
    <p>${lista.length} de ${c.MAX_METAS} metas ativas</p>
    ${lista.length < c.MAX_METAS ? formularioNova() : `<p class="dica">Limite atingido. Arquive uma para criar outra.</p>`}
    <ul class="lista">${lista.map((m) => `<li class="item"><span>${seguro(m.nome)}</span><button data-acao="editar" data-id="${seguro(m.id)}">Editar</button></li>`).join("")}</ul>
    ${arquivadas.length ? `<h2>Arquivadas</h2><ul class="lista">${arquivadas.map((m) => `<li class="item"><span>${seguro(m.nome)}</span><button data-acao="reativar" data-id="${seguro(m.id)}" ${lista.length >= c.MAX_METAS ? "disabled" : ""}>Reativar</button></li>`).join("")}</ul>` : ""}
    ${exemplo ? "" : `<h2>Backup</h2>${backup.novo ? confirmacaoBackup() : areaBackup()}${problema ? "" : areaIlegivel()}`}`;
}

function areaBackup() {
  return `
    <p>Por enquanto seus dados ficam só neste aparelho. Copie o backup de vez em quando e cole em um lugar seguro, como o app Notas.</p>
    <button data-acao="copiar">Copiar backup</button>
    <form id="form-backup"><p><label for="texto-backup">Restaurar um backup</label></p><textarea id="texto-backup" required placeholder="Cole aqui o texto copiado">${seguro(backup.texto)}</textarea><button id="enviar-backup" class="perigo">Substituir meus dados pelo backup</button></form>
    ${avisoBackup()}
    ${dados.copiaAnterior() ? `<p class="dica">Os dados de antes da última troca estão guardados. Desfazer coloca eles de volta e guarda os atuais no lugar.</p><button id="desfazer-backup" data-acao="desfazer-backup">Desfazer a última troca</button>` : ""}`;
}

function confirmacaoBackup() {
  const anterior = dados.copiaAnterior();
  return `
    <p><b>Você vai substituir ${tamanho(estado)} pelo backup.</b></p>
    <p>Os dados atuais ficam guardados neste aparelho, para você poder desfazer.</p>
    ${anterior ? `<p>Só a última cópia fica guardada. A da troca anterior, com ${tamanho(anterior)}, será apagada.</p>` : ""}
    ${avisoBackup()}
    <div class="opcoes"><button id="cancelar-backup" data-acao="cancelar-backup">Cancelar</button><button id="confirmar-backup" data-acao="confirmar-backup" class="perigo">Substituir</button></div>`;
}

const avisoBackup = () => (backup.aviso ? `<p role="status"><b>${seguro(backup.aviso)}</b></p>` : "");

// Aparece no topo de todas as telas quando a leitura falha e, depois, continua no fim de Metas.
function areaIlegivel() {
  const originais = dados.ilegiveis();
  if (!originais.length) return "";
  const textos = {
    "guardado": "O conteúdo original está guardado neste aparelho e não será alterado.",
    "sem cópia": "Falta espaço para guardar uma cópia do original. Para não apagar ele, o app não vai salvar nada novo. Copie o conteúdo e cole em um lugar seguro.",
  };
  return `
    <h2>${problema ? "Não consegui ler seus dados salvos" : "Dados que não consegui ler"}</h2>
    <p>${textos[problema ?? "guardado"]}</p>
    ${originais.map((_, i) => `<p><button id="copiar-original-${i}" data-acao="copiar-original" data-n="${i}">Copiar conteúdo original${originais.length > 1 ? ` ${i + 1}` : ""}</button></p><textarea id="original-${i}" aria-label="Conteúdo original" readonly hidden></textarea>`).join("")}`;
}

const telas = { hoje: telaDia, mes: telaMes, evolucao: telaEvolucao, metas: telaMetas };

function desenhar() {
  const nome = telas[location.hash.slice(1)] ? location.hash.slice(1) : "hoje";
  const foco = document.activeElement?.id;
  tela.innerHTML = (recado ? `<p role="status"><b>${seguro(recado)}</b></p>` : "") + (problema && !exemplo ? areaIlegivel() : "") + telas[nome]();
  recado = "";
  backup.aviso = "";
  $("#aviso-exemplo").hidden = !exemplo;
  document.querySelectorAll("nav a").forEach((a) => (a.hash === `#${nome}` ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  if (foco) document.getElementById(foco)?.focus({ preventScroll: true });
}

// ---------- Ações ----------
function criarMeta(texto) {
  const nome = texto.trim();
  if (!nome || ativas().length >= c.MAX_METAS) return;
  if (ativas().some((m) => m.nome.toLowerCase() === nome.toLowerCase())) return gravar("Essa meta já existe.");
  estado.metas.push({ id: dados.novoId(), nome, periodos: [{ de: hoje, ate: null }] });
  gravar();
}

function trocarDados(novo, mensagem) {
  const deuCerto = dados.trocar(estado, novo);
  if (deuCerto) estado = novo;
  backup.aviso = deuCerto ? mensagem : "Não consegui guardar uma cópia dos dados atuais neste aparelho. Nada foi alterado.";
  return deuCerto;
}

const acoes = {
  marcar({ id }) {
    // Se a data virou, atualizarData passa para o dia novo. O toque vale para o dia que estava na tela.
    const diaNaTela = diaAberto;
    atualizarData();
    diaAberto = diaNaTela;
    if (!c.podeEditar(diaAberto, hoje)) return desenhar();
    estado.marcas = c.alternarMarca(estado.marcas, diaAberto, id, hoje, new Date().toISOString());
    gravar();
  },
  dia({ n }) { diaAberto = c.somarDias(diaAberto, Number(n)); desenhar(); },
  "voltar-hoje"() { diaAberto = hoje; desenhar(); },
  "abrir-dia"({ dia }) { diaAberto = dia; location.hash = "hoje"; },
  mes({ n }) {
    const [ano, mes] = mesAberto.split("-").map(Number);
    mesAberto = c.paraTexto(new Date(ano, mes - 1 + Number(n), 1, 12)).slice(0, 7);
    desenhar();
  },
  sugestao({ nome }) { criarMeta(nome); },
  exemplo() { exemplo = true; estado = dados.gerarExemplo(hoje); diaAberto = hoje; location.hash === "#evolucao" ? desenhar() : (location.hash = "evolucao"); },
  editar({ id }) {
    editando = estado.metas.find((m) => m.id === id);
    $("#nome-editar").value = editando.nome;
    $("#excluir").textContent = "Excluir com todo o histórico";
    editor.showModal();
  },
  reativar({ id }) {
    if (ativas().length >= c.MAX_METAS) return;
    estado.metas.find((m) => m.id === id).periodos.push({ de: hoje, ate: null });
    gravar();
  },
  async copiar() {
    const texto = JSON.stringify(estado);
    try { await navigator.clipboard.writeText(texto); recado = "Backup copiado."; desenhar(); }
    catch { $("#texto-backup").value = texto; $("#texto-backup").select(); }
  },
  async "copiar-original"({ n }) {
    const texto = dados.ilegiveis()[n];
    try { await navigator.clipboard.writeText(texto); $(`#copiar-original-${n}`).textContent = "Conteúdo copiado"; }
    catch { const campo = $(`#original-${n}`); campo.hidden = false; campo.value = texto; campo.select(); }
  },
  "cancelar-backup"() { backup.novo = null; desenhar(); },
  "confirmar-backup"() {
    if (trocarDados(backup.novo, "Backup restaurado.")) backup = { texto: "", novo: null, aviso: backup.aviso };
    desenhar();
  },
  "desfazer-backup"() {
    const anterior = dados.copiaAnterior();
    if (anterior) trocarDados(anterior, "Pronto, os dados de antes voltaram.");
    desenhar();
  },
};

document.addEventListener("click", (evento) => {
  const botao = evento.target.closest("[data-acao]");
  if (botao) acoes[botao.dataset.acao]({ ...botao.dataset });
});
document.addEventListener("change", (evento) => {
  if (evento.target.id === "filtro") { filtro = evento.target.value; desenhar(); }
});
document.addEventListener("submit", (evento) => {
  evento.preventDefault();
  if (evento.target.id === "form-nova") { atualizarData(); criarMeta($("#nome-nova").value); }
  if (evento.target.id === "form-meta") {
    const nome = $("#nome-editar").value.trim();
    if (!nome) return;
    editando.nome = nome; editor.close(); gravar();
  }
  if (evento.target.id === "form-backup") {
    backup.texto = $("#texto-backup").value;
    try { backup.novo = dados.validar(JSON.parse(backup.texto)); }
    catch { backup.aviso = "Esse texto não é um backup válido. Nada foi alterado."; }
    desenhar();
    $("#cancelar-backup")?.focus();
  }
});
$("#arquivar").onclick = () => { atualizarData(); editando.periodos.find((p) => !p.ate).ate = hoje; editor.close(); gravar(); };
$("#excluir").onclick = (evento) => {
  const pergunta = "Toque de novo para apagar para sempre";
  if (evento.target.textContent !== pergunta) return void (evento.target.textContent = pergunta);
  estado.metas = estado.metas.filter((m) => m !== editando);
  for (const [dia, marcas] of Object.entries(estado.marcas)) {
    delete marcas[editando.id];
    if (!Object.keys(marcas).length) delete estado.marcas[dia];
  }
  editor.close(); gravar();
};
$("#fechar").onclick = () => editor.close();
$("#sair-exemplo").onclick = () => { exemplo = false; ({ estado, problema } = dados.carregar()); diaAberto = hoje; location.hash === "#hoje" ? desenhar() : (location.hash = "hoje"); };
addEventListener("hashchange", () => { desenhar(); scrollTo(0, 0); });

// No iPhone o app pode ficar aberto de um dia para o outro.
function atualizarData() {
  const agora = c.paraTexto(new Date());
  if (agora === hoje) return false;
  if (diaAberto === hoje) diaAberto = agora;
  hoje = agora;
  return true;
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && atualizarData()) desenhar(); });

desenhar();
// Service worker: guarda os arquivos para o app abrir sem internet.
navigator.serviceWorker?.register("sw.js").catch(() => {});
