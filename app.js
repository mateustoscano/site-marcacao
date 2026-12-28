// Tela e cliques. As contas ficam em calculos.js e o armazenamento em dados.js.
import * as c from "./calculos.js";
import * as dados from "./dados.js";
import { alturaNaTela, animarBarra, limparParticulas } from "./animacao.js";

const $ = (seletor) => document.querySelector(seletor);
const tela = $("#tela");
const editor = $("#editor");
const janelaNova = $("#nova");
const janelaDias = $("#janela-dias");
const CERTO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l5 5L20 6"/></svg>';
const SETA_ANTES = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
const SETA_DEPOIS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
const SEMANA = c.DIAS_DA_SEMANA;
const ERRADO = '<svg class="x" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';
const FOLGA = '<svg class="x" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 12h10"/></svg>';
const DESENHOS = { "cumprida": CERTO, "não cumprida": ERRADO, "folga": FOLGA };

let { estado, problema } = dados.carregar(); // problema: os dados salvos não puderam ser lidos
let exemplo = false;
let estadoReal = null; // os dados da pessoa, enquanto o exemplo está na tela
let perguntouEm = 0; // quando "Excluir" pediu a confirmação
let hoje = c.paraTexto(new Date());
let diaAberto = hoje; // dia das metas que estão na tela, no Início e na aba Dia
let telaAtual = "inicio";
let periodo = "dias"; // gráfico do Início: "dias" (7 dias) ou "semanas" (12 semanas)
let modoLinha = "semana"; // aba da Linha do tempo: "dia", "semana" ou "mes"
let semanaAberta = hoje; // qualquer dia da semana que está na tela
let metaAberta = ""; // id da meta no Detalhe
let verArquivadas = false;
let diasEscolhidos = []; // dias ligados na janela Nova meta ou Editar dias
let mesAberto = hoje.slice(0, 7); // usado no Mês e no Detalhe
let filtro = ""; // id da meta escolhida na tela Mês; vazio = todas
let recado = "";
// Restauração: formulário aberto, texto colado e, enquanto espera a confirmação, os dados dele.
let backup = { aberto: false, texto: "", novo: null, aviso: "" };

// Todo texto digitado passa por aqui antes de virar HTML (evita ataque XSS:
// alguém escrever código no nome da meta e o navegador executar).
const seguro = (texto) => String(texto).replace(/[&<>"']/g, (l) => `&#${l.charCodeAt(0)};`);
const formatar = (dia, opcoes) => c.paraData(dia).toLocaleDateString("pt-BR", opcoes);
const maiuscula = (t) => t[0].toUpperCase() + t.slice(1);
const tamanho = (dadosContados) => {
  const { metas, dias } = c.resumir(dadosContados);
  return `${metas} ${metas === 1 ? "meta" : "metas"} e ${dias} ${dias === 1 ? "dia marcado" : "dias marcados"}`;
};
const ativas = () => c.metasAtivas(estado);
const nomeDoDia = (dia) => ({ [hoje]: "Hoje", [c.somarDias(hoje, -1)]: "Ontem", [c.somarDias(hoje, -2)]: "Anteontem" })[dia];

function gravar(mensagem = "") {
  recado = mensagem;
  if (!exemplo && !dados.salvar(estado)) recado = "Não consegui salvar neste aparelho. Copie o backup em Ajustes antes de fechar.";
  desenhar();
}

// ---------- Telas ----------
function convite() {
  return `
    <h1>O que você quer cumprir todo dia?</h1>
    <p>Crie sua primeira meta e marque só quando cumprir de verdade.</p>
    <button class="cheio largo" data-acao="nova">Criar a primeira meta</button>
    <button class="largo" data-acao="exemplo">Ver com dados de exemplo</button>`;
}

function telaInicio() {
  if (!estado.metas.length) return convite();
  const { subtitulo, numero, detalhe, desenho } = periodo === "semanas" ? evolucaoSemanas() : evolucaoDias();
  const metas = c.metasDoDia(estado, diaAberto);
  const feitas = metas.filter((m) => c.estaMarcada(estado, diaAberto, m.id)).length;
  const atencao = c.precisaDeAtencao(estado, hoje);
  const nome = nomeDoDia(diaAberto)?.toLowerCase() ?? formatar(diaAberto, { day: "numeric", month: "long" });
  // As caixas "colunas" só aparecem em telas largas (ver o fim do style.css).
  return `<div class="colunas"><div>
    <div class="resumo">
      <div><h1>Sua evolução</h1><p class="dica">${subtitulo}</p></div>
      <div><b>${numero}</b><span class="dica">${detalhe}</span></div>
    </div>
    ${seletor("periodo", "Período do gráfico", { dias: "7 dias", semanas: "12 semanas" }, periodo)}
    ${desenho}
    </div><div>
    <div class="titulo"><h2>Metas de ${nome}</h2>${metas.length ? `<b>${feitas} de ${metas.length}</b>` : ""}</div>
    ${metas.length ? listaDoDia(metas) : semMetas(diaAberto) || `<p>Nenhuma meta ativa.</p><button class="cheio largo" data-acao="nova">Criar meta</button>`}
    ${diaAberto === hoje ? "" : `<button class="largo" data-acao="voltar-hoje">Voltar para hoje</button>`}
    ${atencao ? `<p class="atencao"><b>Precisa de atenção</b> ${seguro(atencao.meta.nome)}: ${atencao.porcento}% nos últimos 30 dias.</p>` : ""}
    </div></div>`;
}

const seletor = (acao, rotulo, opcoes, atual) => `
  <div class="seletor" role="group" aria-label="${rotulo}">${Object.entries(opcoes).map(([valor, nome]) => `<button id="${acao}-${valor}" data-acao="${acao}" data-valor="${valor}" aria-pressed="${valor === atual}">${nome}</button>`).join("")}</div>`;

const eixo = (marcas, unidade = "") => `<div class="eixo" aria-hidden="true">${marcas.map((n) => `<span>${n}${unidade}</span>`).join("")}</div>`;

// Aviso do dia em que todas as metas estão de folga, ou vazio se não for o caso.
const semMetas = (dia) => (c.diaDeFolga(estado, dia) ? `<p>${dia === hoje ? "Nada para hoje." : "Nada para este dia."} Dia de folga.</p>` : "");

function evolucaoDias() {
  const dias = c.ultimosDias(estado, hoje);
  const soma = (campo) => dias.reduce((total, d) => total + d[campo], 0);
  const marcas = c.marcasDoEixo(Math.max(...dias.map((d) => d.total)));
  const desenho = `
    <div class="grafico" style="--intervalos:${marcas.length - 1}">
      ${eixo(marcas)}
      ${dias.map(({ dia, feitas, total }) => `<button class="coluna ${dia === hoje ? "atual" : ""}" data-acao="abrir-dia" data-dia="${dia}" aria-label="${formatar(dia, { weekday: "long", day: "numeric", month: "long" })}: ${feitas} de ${total} cumpridas">
        <span class="area"><i style="height:${(feitas / marcas[0]) * 100}%"></i></span>${dia === hoje ? "hoje" : diaDaSemana(dia)}</button>`).join("")}
    </div>`;
  return { subtitulo: "Metas cumpridas nos últimos 7 dias", numero: soma("feitas"), detalhe: `de ${soma("total")}`, desenho };
}

function evolucaoSemanas() {
  const semanas = c.ultimasSemanas(estado, hoje);
  const conta = c.contar(estado, semanas[0].inicio, hoje, hoje);
  const marcas = c.marcasDoEixo(100);
  const data = (dia, mes) => formatar(dia, { day: "numeric", month: mes });
  const desenho = `
    <div class="grafico semanas" style="--intervalos:${marcas.length - 1}">
      ${eixo(marcas, "%")}
      ${semanas.map(({ inicio, fim, porcento }) => `<span class="coluna ${fim === hoje ? "atual" : ""}" role="img" aria-label="${data(inicio, "long")} a ${data(fim, "long")}: ${porcento === null ? "sem metas para contar" : `${porcento}% cumprido`}">
        <span class="area">${porcento === null ? "" : `<i style="height:${porcento}%"></i>`}</span></span>`).join("")}
      <p class="legenda" aria-hidden="true"><span>até ${data(semanas[0].fim, "short").replace(".", "")}</span><span>últimos 7 dias</span></p>
    </div>`;
  return {
    subtitulo: "Porcentagem em 12 semanas",
    numero: conta.porcento === null ? "–" : `${conta.porcento}%`,
    detalhe: conta.total ? `${conta.feitas} de ${conta.total}` : "sem registros",
    desenho,
  };
}

// Barra que muda ao marcar uma meta: a do dia ou, em 12 semanas, a última. Fora do Início, não existe.
const barraDoGrafico = (dia) => $(periodo === "semanas" ? ".semanas .atual i" : `.coluna[data-dia="${dia}"] i`);

const diaDaSemana = (dia) => SEMANA[c.paraData(dia).getDay()];

// Metas marcáveis do dia que está na tela (diaAberto).
function listaDoDia(metas) {
  const editavel = c.podeEditar(diaAberto, hoje);
  return `<ul class="lista">${metas.map((m) => {
    const marca = estado.marcas[diaAberto]?.[m.id];
    return `<li><button class="meta" id="meta-${seguro(m.id)}" data-acao="marcar" data-id="${seguro(m.id)}" aria-pressed="${Boolean(marca)}" ${editavel ? "" : "disabled"}>
      <span class="caixa">${CERTO}</span><span>${seguro(m.nome)}</span><small>${marca?.depois ? "marcada depois" : ""}</small></button></li>`;
  }).join("")}</ul>
  ${editavel ? "" : `<p class="dica">Só dá para corrigir até ${c.DIAS_PARA_CORRIGIR} dias atrás.</p>`}`;
}

// Título com setas, usado no Dia, na Semana, no Mês e no Detalhe.
const topo = (acao, [antes, depois], titulo, detalhe, noFim) => `
  <div class="topo">
    <button id="${acao}-antes" data-acao="${acao}" data-n="-1" aria-label="${antes}">${SETA_ANTES}</button>
    <div><h2>${titulo}</h2><p class="dica">${detalhe}</p></div>
    <button id="${acao}-depois" data-acao="${acao}" data-n="1" aria-label="${depois}" ${noFim ? "disabled" : ""}>${SETA_DEPOIS}</button>
  </div>`;

const cumprido = (conta, vazio) => (conta.porcento === null ? vazio : `${conta.porcento}% cumprido, ${conta.feitas} de ${conta.total}`);

function telaLinhaDoTempo() {
  if (!estado.metas.length) return convite();
  return `
    <div class="cabeca"><h1>Linha do tempo</h1>
    ${seletor("modo", "Período", { dia: "Dia", semana: "Semana", mes: "Mês" }, modoLinha)}</div>
    ${{ dia: telaDia, semana: telaSemana, mes: telaMes }[modoLinha]()}`;
}

function telaDia() {
  const metas = c.metasDoDia(estado, diaAberto);
  const feitas = metas.filter((m) => c.estaMarcada(estado, diaAberto, m.id)).length;
  const nome = nomeDoDia(diaAberto);
  const data = formatar(diaAberto, { weekday: nome ? "long" : undefined, day: "numeric", month: "long" });
  return `
    ${topo("dia", ["Dia anterior", "Próximo dia"], nome ?? maiuscula(formatar(diaAberto, { weekday: "long" })), data, diaAberto >= hoje)}
    ${metas.length ? `<div class="titulo"><span>Metas cumpridas</span><b>${feitas} de ${metas.length}</b></div>${listaDoDia(metas)}` : semMetas(diaAberto) || `<p>Nenhuma meta valia neste dia.</p>`}
    ${diaAberto === hoje ? "" : `<button class="largo" data-acao="voltar-hoje">Voltar para hoje</button>`}`;
}

function telaSemana() {
  const { dias, linhas, totais, total } = c.planilha(estado, semanaAberta, hoje);
  const [primeiro, ultimo] = [dias[0], dias[6]];
  const mesmoMes = primeiro.slice(0, 7) === ultimo.slice(0, 7);
  const curto = (dia) => `${Number(dia.slice(8))} de ${formatar(dia, { month: "short" }).replace(".", "")}`;
  const titulo = mesmoMes ? `${Number(primeiro.slice(8))} a ${formatar(ultimo, { day: "numeric", month: "long" })}` : `${curto(primeiro)} a ${curto(ultimo)}`;
  // A coluna inteira abre o dia. O botão do cabeçalho serve para o teclado e o leitor de tela.
  const abre = (dia) => (dia > hoje ? "" : `data-acao="abrir-dia" data-dia="${dia}"`);
  const cabecalho = (dia, i) => {
    const texto = `${SEMANA[i]}<br>${Number(dia.slice(8))}`;
    return `<th scope="col" ${dia === hoje ? 'class="hoje"' : ""}>${dia > hoje ? texto : `<button ${abre(dia)} aria-label="Abrir ${formatar(dia, { weekday: "long", day: "numeric", month: "long" })}">${texto}</button>`}</th>`;
  };
  return `
    ${topo("semana", ["Semana anterior", "Próxima semana"], titulo, cumprido(c.contar(estado, primeiro, ultimo, hoje), "Sem registros nesta semana"), ultimo >= hoje)}
    ${linhas.length ? `<table class="planilha">
      <thead><tr><th scope="col">Meta</th>${dias.map(cabecalho).join("")}<th scope="col">Total</th></tr></thead>
      <tbody>${linhas.map((l) => `<tr><th scope="row">${seguro(l.meta.nome)}</th>${l.celulas.map((s, i) => `<td ${abre(dias[i])}>${s ? `<span role="img" aria-label="${s}">${DESENHOS[s]}</span>` : ""}</td>`).join("")}<td>${l.total}</td></tr>`).join("")}</tbody>
      <tfoot><tr><th scope="row">Total do dia</th>${totais.map((n, i) => `<td ${abre(dias[i])}>${dias[i] > hoje ? "" : n}</td>`).join("")}<td>${total}</td></tr></tfoot>
    </table>
    <p class="dica">Toque em um dia para abrir e corrigir. Traço: folga. Em branco: dia sem nenhuma marca ou em que a meta não existia.</p>` : `<p>Nenhuma meta valia nesta semana.</p>`}`;
}

// Dados do mês aberto, para o Mês e o Detalhe.
function mesNaTela(id = null) {
  const [ano, mes] = mesAberto.split("-").map(Number);
  const quantos = new Date(ano, mes, 0).getDate();
  const dias = Array.from({ length: quantos }, (_, i) => `${mesAberto}-${String(i + 1).padStart(2, "0")}`);
  const nome = formatar(dias[0], { month: "long" });
  return {
    dias,
    nome,
    titulo: maiuscula(nome) + (mesAberto.slice(0, 4) === hoje.slice(0, 4) ? "" : ` de ${ano}`),
    inicio: SEMANA.map((d) => `<span>${d}</span>`).join("") + "<span></span>".repeat(c.paraData(dias[0]).getDay()),
    conta: c.contar(estado, dias[0], dias.at(-1), hoje, id),
    noFim: mesAberto >= hoje.slice(0, 7),
  };
}
const SETAS_MES = ["Mês anterior", "Próximo mês"];

function telaMes() {
  if (!estado.metas.some((m) => m.id === filtro)) filtro = "";
  const { dias, titulo, inicio, conta, noFim } = mesNaTela(filtro || null);
  const celulas = dias.map((dia, i) => {
    const metas = c.metasDoDia(estado, dia);
    const feitas = metas.filter((m) => c.estaMarcada(estado, dia, m.id)).length;
    const folga = dia <= hoje && c.diaDeFolga(estado, dia);
    let desenho = folga ? FOLGA : "", descricao = folga ? "folga" : `${feitas} de ${metas.length} cumpridas`, nivel = metas.length ? (feitas / metas.length) * 100 : 0;
    if (filtro) {
      const s = c.situacao(estado, dia, filtro, hoje);
      nivel = 0;
      desenho = DESENHOS[s] ?? "";
      descricao = s || "em branco";
    }
    return `<button class="dia ${dia === hoje ? "hoje" : ""} ${desenho || filtro ? "marca" : ""}" style="--p:${nivel}%" data-acao="abrir-dia" data-dia="${dia}" ${dia > hoje ? "disabled" : ""} aria-label="${formatar(dia, { day: "numeric", month: "long" })}: ${descricao}">${i + 1}${desenho}</button>`;
  }).join("");
  return `
    ${topo("mes", SETAS_MES, titulo, cumprido(conta, "Sem registros neste mês"), noFim)}
    <div class="campo"><label for="filtro">Mostrar</label>
    <select id="filtro"><option value="">Todas as metas</option>${estado.metas.map((m) => `<option value="${seguro(m.id)}" ${m.id === filtro ? "selected" : ""}>${seguro(m.nome)}</option>`).join("")}</select></div>
    <div class="mes">${inicio}${celulas}</div>
    <p class="dica">${filtro ? "Traço: folga. Em branco: dia sem nenhuma marca ou em que a meta não existia." : "Quanto mais cheio o quadrado, mais metas cumpridas. Traço: folga."} Toque em um dia para abrir.</p>`;
}

const todoDia = (meta) => c.diasDaMeta(meta).length === 7;
const seguidos = (meta, vezes) => (todoDia(meta) ? (vezes === 1 ? "dia seguido" : "dias seguidos") : vezes === 1 ? "vez seguida" : "vezes seguidas");

function telaMetas() {
  if (!estado.metas.length) return convite();
  const lista = ativas();
  const arquivadas = estado.metas.filter((m) => !lista.includes(m));
  const linha = (m, detalhe, numero) => `<li><a class="item" href="${seguro(c.linkDaMeta(m.id))}"><span>${seguro(m.nome)}<small>${todoDia(m) ? "" : `${c.textoDosDias(c.diasDaMeta(m))} · `}${detalhe}</small></span>${numero}</a></li>`;
  return `
    <div><h1>Metas</h1><p class="dica">${lista.length} de ${c.MAX_METAS} ativas. Porcentagem dos últimos 30 dias.</p></div>
    ${lista.length ? `<ul class="lista">${lista.map((m) => {
      const vezes = c.sequenciaAtual(estado, m.id, hoje);
      const { porcento } = c.contar(estado, c.somarDias(hoje, -29), hoje, hoje, m.id);
      return linha(m, vezes ? `${vezes} ${seguidos(m, vezes)}` : "Sem sequência agora", `<b>${porcento === null ? "–" : `${porcento}%`}</b>`);
    }).join("")}</ul>` : `<p>Nenhuma meta ativa.</p>`}
    ${arquivadas.length ? `<div class="titulo"><b>Arquivadas</b><button id="ver-arquivadas" class="texto" data-acao="arquivadas" aria-expanded="${verArquivadas}">${verArquivadas ? "Ocultar" : `Ver ${arquivadas.length}`}</button></div>
    ${verArquivadas ? `<ul class="lista">${arquivadas.map((m) => linha(m, "Arquivada", "")).join("")}</ul>` : ""}` : ""}`;
}

const metaDoDetalhe = () => estado.metas.find((m) => m.id === metaAberta);

function telaDetalhe() {
  const meta = metaDoDetalhe();
  const ativa = ativas().includes(meta);
  const cheio = ativas().length >= c.MAX_METAS;
  const { dias, nome, titulo, inicio, conta, noFim } = mesNaTela(meta.id);
  const sequencia = c.sequenciaAtual(estado, meta.id, hoje);
  const quadros = [
    [sequencia, seguidos(meta, sequencia)],
    // Mateus: o quadro da melhor sequência entra aqui, depois de criar melhorSequencia em calculos.js:
    // [c.melhorSequencia(estado, meta.id), "melhor sequência"],
    [conta.porcento === null ? "–" : `${conta.porcento}%`, `em ${nome}`],
  ];
  // Diferente da planilha, aqui o dia sem nenhuma marca fica cinza, porque conta na porcentagem.
  const situacoes = dias.map((dia) => {
    const falhou = dia < hoje && c.metasDoDia(estado, dia).includes(meta);
    return c.situacao(estado, dia, meta.id, hoje) || (falhou ? "não cumprida" : "");
  });
  const classes = { "cumprida": "feita", "não cumprida": "falhou", "folga": "folga" };
  const celulas = dias.map((dia, i) => `<span role="img" class="${classes[situacoes[i]] ?? ""} ${dia === hoje ? "hoje" : ""}" aria-label="${formatar(dia, { day: "numeric", month: "long" })}: ${situacoes[i] || "em branco"}">${i + 1}</span>`).join("");
  return `
    <a class="voltar" href="#metas">${SETA_ANTES}Metas</a>
    <div><h1>${seguro(meta.nome)}</h1><p class="dica">${maiuscula(c.textoDosDias(c.diasDaMeta(meta)))}${ativa ? "" : ". Arquivada: o histórico continua guardado."}</p></div>
    <div class="quadros">${quadros.map(([numero, texto]) => `<div><b>${numero}</b><span class="dica">${texto}</span></div>`).join("")}</div>
    ${topo("mes", SETAS_MES, titulo, conta.total ? `${conta.feitas} de ${conta.total} ${conta.total === 1 ? "dia" : "dias"}` : "Sem registros neste mês", noFim)}
    <div class="calendario">${inicio}${celulas}</div>
    ${situacoes.includes("folga") ? `<p class="dica">Vermelho: cumprida. Cinza: não cumprida. Tracejado: folga.</p>` : ""}
    <div class="dupla"><button id="editar-meta" data-acao="editar">Editar nome</button>${ativa ? `<button id="editar-dias" data-acao="editar-dias">Editar dias</button>` : `<button data-acao="reativar" ${cheio ? "disabled" : ""}>Reativar</button>`}</div>
    ${ativa ? `<button class="largo" data-acao="arquivar">Arquivar</button>` : ""}
    ${!ativa && cheio ? `<p class="dica">Para reativar, arquive outra: o limite é de ${c.MAX_METAS} metas ativas.</p>` : ""}
    <button id="excluir" class="perigo largo" data-acao="excluir">Excluir com todo o histórico</button>`;
}

function telaAjustes() {
  if (exemplo) return `<h1>Ajustes</h1><p>Saia do exemplo para ver o backup dos seus dados.</p>`;
  return `
    <h1>Ajustes</h1>
    <section class="cartao"><h2>Backup</h2>${backup.novo ? confirmacaoBackup() : areaBackup()}</section>
    ${dados.copiaAnterior() && !backup.novo ? `<section class="cartao"><h2>Desfazer</h2><p class="dica">Volta para os dados de antes da última troca. Os atuais ficam guardados no lugar deles.</p><button id="desfazer-backup" class="largo" data-acao="desfazer-backup">Desfazer a última troca</button></section>` : ""}
    <section class="cartao"><h2>Dados de exemplo</h2><p class="dica">Mostra o app cheio, sem mexer nos seus dados.</p><button class="largo" data-acao="exemplo">Abrir exemplo</button></section>
    ${problema ? "" : areaIlegivel()}`;
}

function areaBackup() {
  return `
    <p class="dica">Seus dados ficam só neste aparelho. Guarde uma cópia no app Notas.</p>
    <button id="copiar-backup" class="cheio largo" data-acao="copiar">Copiar backup</button>
    ${backup.aberto ? `<form id="form-backup"><label for="texto-backup">Restaurar um backup</label><textarea id="texto-backup" required placeholder="Cole aqui o texto copiado">${seguro(backup.texto)}</textarea><button id="enviar-backup" class="perigo largo">Substituir meus dados pelo backup</button></form>`
      : `<button id="abrir-restaurar" class="largo" data-acao="abrir-restaurar">Restaurar um backup</button>`}
    ${avisoBackup()}`;
}

function confirmacaoBackup() {
  const anterior = dados.copiaAnterior();
  return `
    <p><b>Você vai substituir ${tamanho(estado)} pelo backup.</b></p>
    <p>Os dados atuais ficam guardados neste aparelho, para você poder desfazer.</p>
    ${anterior ? `<p>Só a última cópia fica guardada. A da troca anterior, com ${tamanho(anterior)}, será apagada.</p>` : ""}
    ${avisoBackup()}
    <div class="dupla"><button id="cancelar-backup" data-acao="cancelar-backup">Cancelar</button><button id="confirmar-backup" data-acao="confirmar-backup" class="perigo">Substituir</button></div>`;
}

const avisoBackup = () => (backup.aviso ? `<p role="status"><b>${seguro(backup.aviso)}</b></p>` : "");

// Aparece no topo de todas as telas quando a leitura falha e, depois, continua no fim de Ajustes.
function areaIlegivel() {
  const originais = dados.ilegiveis();
  if (!originais.length) return "";
  const textos = {
    "guardado": "O conteúdo original está guardado neste aparelho e não será alterado.",
    "sem cópia": "Falta espaço para guardar uma cópia do original. Para não apagar ele, o app não vai salvar nada novo. Copie o conteúdo e cole em um lugar seguro.",
  };
  return `<section class="cartao">
    <h2>${problema ? "Não consegui ler seus dados salvos" : "Dados que não consegui ler"}</h2>
    <p>${textos[problema ?? "guardado"]}</p>
    ${originais.map((_, i) => `<button id="copiar-original-${i}" class="largo" data-acao="copiar-original" data-n="${i}">Copiar conteúdo original${originais.length > 1 ? ` ${i + 1}` : ""}</button><textarea id="original-${i}" aria-label="Conteúdo original" readonly hidden></textarea>`).join("")}
  </section>`;
}

const telas = { inicio: telaInicio, "linha-do-tempo": telaLinhaDoTempo, metas: telaMetas, meta: telaDetalhe, ajustes: telaAjustes };

function desenhar() {
  if (telaAtual === "meta" && !metaDoDetalhe()) telaAtual = "metas"; // meta excluída ou link antigo
  const foco = document.activeElement?.id;
  tela.innerHTML = (recado ? `<p role="status"><b>${seguro(recado)}</b></p>` : "") + (problema && !exemplo ? areaIlegivel() : "") + telas[telaAtual]();
  tela.dataset.tela = telaAtual; // o CSS de telas largas muda conforme a tela
  recado = "";
  backup.aviso = "";
  $("#aviso-exemplo").hidden = !exemplo;
  const aba = telaAtual === "meta" ? "metas" : telaAtual;
  document.querySelectorAll("nav a").forEach((a) => (a.hash === `#${aba}` ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  if (foco) document.getElementById(foco)?.focus({ preventScroll: true });
}

// Lê o endereço e escolhe a tela. O Início sempre abre em hoje e em 7 dias.
function abrirLink() {
  const { tela: nome, modo, id } = c.telaDoLink(location.hash);
  telaAtual = nome;
  if (id) { metaAberta = id; mesAberto = hoje.slice(0, 7); }
  if (modo) modoLinha = modo;
  if (nome === "inicio" || modo === "dia") diaAberto = hoje;
  if (nome === "inicio") periodo = "dias";
  limparParticulas();
  desenhar();
}

function irPara(nome) {
  if (location.hash !== `#${nome}`) return void (location.hash = nome);
  abrirLink();
  scrollTo(0, 0);
}

// ---------- Ações ----------
const textoLimite = `Você já tem ${c.MAX_METAS} metas ativas, que é o limite. Para criar outra, arquive uma: o histórico dela continua guardado.`;

// Devolve o motivo se não der para criar.
function criarMeta(texto) {
  const nome = texto.trim();
  if (!nome) return "Escreva o nome da meta.";
  if (!diasEscolhidos.length) return textoSemDias;
  if (ativas().length >= c.MAX_METAS) return textoLimite;
  if (ativas().some((m) => m.nome.toLowerCase() === nome.toLowerCase())) return "Essa meta já existe.";
  estado.metas.push({ id: dados.novoId(), nome, periodos: [c.novoPeriodo(hoje, diasEscolhidos)] });
  if (telaAtual === "inicio") diaAberto = hoje; // depois da meia-noite a lista podia estar em ontem
  gravar();
  return "";
}

function avisar(seletorDoAviso, texto) {
  $(seletorDoAviso).textContent = texto;
  $(seletorDoAviso).hidden = !texto;
}

// ---------- Escolha dos dias (Nova meta e Editar dias) ----------
const textoSemDias = "Escolha pelo menos um dia.";
document.querySelectorAll(".escolha-dias").forEach((campo) => {
  const nomes = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
  campo.innerHTML = `
    <div class="sete">${SEMANA.map((d, i) => `<button type="button" data-acao="alternar-dia" data-n="${i}" aria-label="${nomes[i]}">${d}</button>`).join("")}</div>
    <div class="opcoes"><button type="button" data-acao="atalho-dias" data-dias="0123456">Todo dia</button><button type="button" data-acao="atalho-dias" data-dias="12345">Seg a sex</button></div>`;
});

function escolherDias(dias) {
  diasEscolhidos = dias;
  document.querySelectorAll('[data-acao="alternar-dia"]').forEach((b) => b.setAttribute("aria-pressed", dias.includes(Number(b.dataset.n))));
  avisar("#aviso-nova", "");
  avisar("#aviso-dias", "");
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
    const antes = { ...estado };
    const altura = alturaNaTela(barraDoGrafico(diaAberto));
    estado.marcas = c.alternarMarca(estado.marcas, diaAberto, id, hoje, new Date().toISOString());
    gravar(); // recria a tela, por isso a altura foi lida antes
    animarBarra(barraDoGrafico(diaAberto), altura, periodo === "dias" ? c.mudancaDoDia(antes, estado, diaAberto) : "");
  },
  dia({ n }) { diaAberto = c.somarDias(diaAberto, Number(n)); desenhar(); },
  "voltar-hoje"() { diaAberto = hoje; desenhar(); },
  "abrir-dia"({ dia }) { diaAberto = dia; modoLinha = "dia"; irPara("linha-do-tempo"); },
  modo({ valor }) { modoLinha = valor; desenhar(); },
  periodo({ valor }) { periodo = valor; limparParticulas(); desenhar(); },
  semana({ n }) { semanaAberta = c.somarDias(semanaAberta, 7 * n); desenhar(); },
  mes({ n }) {
    const [ano, mes] = mesAberto.split("-").map(Number);
    mesAberto = c.paraTexto(new Date(ano, mes - 1 + Number(n), 1, 12)).slice(0, 7);
    desenhar();
  },
  nova() {
    const cheio = ativas().length >= c.MAX_METAS;
    $("#form-nova").hidden = cheio;
    $("#limite-nova").hidden = !cheio;
    $("#texto-limite").textContent = textoLimite;
    $("#nome-nova").value = "";
    escolherDias([0, 1, 2, 3, 4, 5, 6]);
    janelaNova.showModal();
  },
  sugestao({ nome }) { $("#nome-nova").value = nome; avisar("#aviso-nova", ""); },
  "alternar-dia"({ n }) {
    const dia = Number(n);
    escolherDias(diasEscolhidos.includes(dia) ? diasEscolhidos.filter((d) => d !== dia) : [...diasEscolhidos, dia]);
  },
  "atalho-dias"({ dias }) { escolherDias([...dias].map(Number)); },
  "fechar-nova"() { janelaNova.close(); },
  "ver-metas"() { janelaNova.close(); irPara("metas"); },
  exemplo() { exemplo = true; estadoReal = estado; estado = dados.gerarExemplo(hoje); irPara("inicio"); },
  arquivadas() { verArquivadas = !verArquivadas; desenhar(); },
  editar() {
    $("#nome-editar").value = metaDoDetalhe().nome;
    editor.showModal();
  },
  "fechar-editor"() { editor.close(); },
  "editar-dias"() { escolherDias([...c.diasDaMeta(metaDoDetalhe())]); janelaDias.showModal(); },
  "fechar-dias"() { janelaDias.close(); },
  arquivar() {
    atualizarData();
    metaDoDetalhe().periodos.find((p) => !p.ate).ate = hoje;
    gravar("Meta arquivada.");
  },
  reativar() {
    if (ativas().length >= c.MAX_METAS) return;
    atualizarData();
    const meta = metaDoDetalhe();
    meta.periodos.push(c.novoPeriodo(hoje, c.diasDaMeta(meta))); // volta com os mesmos dias
    gravar("Meta reativada.");
  },
  excluir() {
    const botao = $("#excluir");
    const pergunta = "Toque de novo para apagar para sempre";
    if (botao.textContent !== pergunta) { perguntouEm = performance.now(); return void (botao.textContent = pergunta); }
    if (performance.now() - perguntouEm < 600) return; // toque duplo sem querer não confirma
    estado.metas = estado.metas.filter((m) => m.id !== metaAberta);
    for (const [dia, marcas] of Object.entries(estado.marcas)) {
      delete marcas[metaAberta];
      if (!Object.keys(marcas).length) delete estado.marcas[dia];
    }
    gravar("Meta excluída.");
    history.replaceState(null, "", "#metas"); // a meta não existe mais: voltar não deve abrir ela
    scrollTo(0, 0);
  },
  async copiar() {
    const texto = JSON.stringify(estado);
    try { await navigator.clipboard.writeText(texto); backup.aviso = "Backup copiado."; desenhar(); }
    catch { backup.aberto = true; desenhar(); $("#texto-backup").value = texto; $("#texto-backup").select(); }
  },
  async "copiar-original"({ n }) {
    const texto = dados.ilegiveis()[n];
    try { await navigator.clipboard.writeText(texto); $(`#copiar-original-${n}`).textContent = "Conteúdo copiado"; }
    catch { const campo = $(`#original-${n}`); campo.hidden = false; campo.value = texto; campo.select(); }
  },
  "abrir-restaurar"() { backup.aberto = true; desenhar(); $("#texto-backup").focus(); },
  "cancelar-backup"() { backup.novo = null; desenhar(); },
  "confirmar-backup"() {
    if (trocarDados(backup.novo, "Backup restaurado.")) backup = { aberto: false, texto: "", novo: null, aviso: backup.aviso };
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
  if (evento.target.id === "form-nova") {
    atualizarData();
    const motivo = criarMeta($("#nome-nova").value);
    if (motivo) avisar("#aviso-nova", motivo);
    else janelaNova.close();
  }
  if (evento.target.id === "form-meta") {
    const nome = $("#nome-editar").value.trim();
    if (!nome) return;
    metaDoDetalhe().nome = nome; editor.close(); gravar();
  }
  if (evento.target.id === "form-dias") {
    if (!diasEscolhidos.length) return avisar("#aviso-dias", textoSemDias);
    atualizarData();
    const meta = metaDoDetalhe();
    meta.periodos = c.mudarDias(meta.periodos, diasEscolhidos, hoje);
    janelaDias.close(); gravar("Dias salvos.");
  }
  if (evento.target.id === "form-backup") {
    backup.texto = $("#texto-backup").value;
    try { backup.novo = dados.validar(JSON.parse(backup.texto)); }
    catch { backup.aviso = "Esse texto não é um backup válido. Nada foi alterado."; }
    desenhar();
    $("#cancelar-backup")?.focus();
  }
});
$("#sair-exemplo").onclick = () => { exemplo = false; estado = estadoReal; lerOutraAba(); irPara("inicio"); };
addEventListener("hashchange", () => { abrirLink(); scrollTo(0, 0); });

// O teclado do iPhone cobre o fim da página sem avisar o CSS. Aqui a janela aberta passa a
// ocupar só a parte visível, com o botão principal logo acima do teclado.
const visivel = window.visualViewport;
function ajustarAoTeclado() {
  const raiz = document.documentElement;
  const coberto = visivel.scale === 1 ? Math.max(0, raiz.clientHeight - visivel.offsetTop - visivel.height) : 0;
  const aberto = coberto > 100; // menos que isso são as barras do navegador
  raiz.toggleAttribute("data-teclado", aberto);
  raiz.style.setProperty("--coberto", aberto ? `${coberto}px` : "0px");
  raiz.style.setProperty("--visivel", aberto ? `${visivel.height}px` : "100dvh");
}
visivel?.addEventListener("resize", ajustarAoTeclado);
visivel?.addEventListener("scroll", ajustarAoTeclado);

// No iPhone o app pode ficar aberto de um dia para o outro.
function atualizarData() {
  const agora = c.paraTexto(new Date());
  if (agora === hoje) return false;
  if (diaAberto === hoje) diaAberto = agora;
  if (semanaAberta === hoje) semanaAberta = agora;
  hoje = agora;
  return true;
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  const leu = lerOutraAba(), virou = atualizarData();
  if (virou && telaAtual === "inicio") diaAberto = hoje;
  if (leu || virou) desenhar();
});

// Com o app aberto em duas abas, a que ficou com dados velhos apagaria as marcas da outra ao salvar.
function lerOutraAba() {
  if (exemplo || !dados.mudouEmOutraAba()) return false;
  ({ estado, problema } = dados.carregar());
  if (!metaDoDetalhe()) { editor.close(); janelaDias.close(); } // a meta foi excluída na outra aba
  return true;
}
addEventListener("storage", () => { if (lerOutraAba()) desenhar(); });

abrirLink();
// Service worker: guarda os arquivos para o app abrir sem internet.
navigator.serviceWorker?.register("sw.js").catch(() => {});
