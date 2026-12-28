// Animação da barra do dia no gráfico do Início. É só visual: não conhece metas nem dados.
// desenhar() recria a tela, então a barra nova parte da altura que a barra antiga tinha.
const SUBIDA = 450; // milissegundos, também na descida
const CURVA = "cubic-bezier(.22,.8,.3,1)"; // desacelera no fim, sem passar do ponto
const SOLTAR_EM = 340; // quando as partículas saem: perto do fim da subida
const MAX_PARTICULAS = 80;
const TAMANHO = [2, 4]; // pixels
const CORES = ["var(--destaque)", "var(--destaque)", "var(--cheio)", "var(--sobre-cheio)"];
// "duracao" em milissegundos; "sobe" e "abre" (para cada lado) em pixels.
const FESTAS = {
  subiu: { quantas: 10, duracao: [450, 700], sobe: [14, 44], abre: 30 },
  completou: { quantas: 40, duracao: [700, 1100], sobe: [30, 120], abre: 95 },
};
const BRILHO = 600;
const COR_DO_BRILHO = "255,77,87"; // a mesma de --destaque, em rgb para poder variar a transparência

const camada = document.querySelector("#particulas");
const reduzirMovimento = matchMedia("(prefers-reduced-motion: reduce)");
const entre = ([menor, maior]) => menor + Math.random() * (maior - menor);

// Altura que está aparecendo agora, mesmo no meio de uma animação.
export const alturaNaTela = (barra) => barra?.getBoundingClientRect().height ?? 0;

// "mudanca" vem de mudancaDoDia. Vazia, a barra só muda de altura.
export function animarBarra(barra, alturaAntes, mudanca = "") {
  if (!barra || reduzirMovimento.matches || !estaVisivel(barra.closest(".grafico"))) return;
  barra.animate([{ height: `${alturaAntes}px` }, { height: `${alturaNaTela(barra)}px` }], { duration: SUBIDA, easing: CURVA });
  const festa = FESTAS[mudanca];
  if (!festa) return;
  setTimeout(() => {
    // Outro toque ou outra tela já trocou esta barra: a festa dela não vale mais.
    if (!barra.isConnected || !estaVisivel(barra.closest(".grafico"))) return;
    soltarParticulas(barra, festa);
    if (mudanca === "completou") brilhar(barra.closest(".coluna"));
  }, SOLTAR_EM);
}

// Ao trocar de tela ou de período, as partículas no ar não fazem mais sentido.
export const limparParticulas = () => camada.replaceChildren();

function estaVisivel(elemento) {
  const { top, bottom } = elemento.getBoundingClientRect();
  return bottom > 0 && top < innerHeight;
}

function soltarParticulas(barra, { quantas, duracao, sobe, abre }) {
  const topo = barra.getBoundingClientRect();
  const origem = camada.getBoundingClientRect(); // a camada rola junto com a página
  const livres = MAX_PARTICULAS - camada.childElementCount;
  for (let i = 0; i < Math.min(quantas, livres); i++) {
    const particula = document.createElement("i");
    const tamanho = entre(TAMANHO);
    particula.style.cssText = `width:${tamanho}px;height:${tamanho}px;background:${CORES[i % CORES.length]};left:${topo.left - origem.left + Math.random() * topo.width}px;top:${topo.top - origem.top}px`;
    camada.append(particula);
    const voo = particula.animate(trajeto(entre([-abre, abre]), entre(sobe)), { duration: entre(duracao), easing: "linear", fill: "forwards" });
    voo.onfinish = () => particula.remove();
  }
}

// Sobe até 60% do tempo, cai de leve e some. Vários pontos formam a curva só com transform.
function trajeto(lado, altura) {
  const PASSOS = 12;
  return Array.from({ length: PASSOS + 1 }, (_, i) => {
    const t = i / PASSOS;
    const x = lado * (1 - (1 - t) ** 2);
    const y = -altura * (1 - (1 - t / 0.6) ** 2);
    return { transform: `translate(${x}px,${y}px)`, opacity: Math.min(1, (1 - t) / 0.4) };
  });
}

function brilhar(coluna) {
  const luz = (fundo, volta, raio) => ({ backgroundColor: `rgba(${COR_DO_BRILHO},${fundo})`, boxShadow: `0 0 ${raio}px rgba(${COR_DO_BRILHO},${volta})` });
  coluna.animate([luz(0, 0, 0), { ...luz(0.22, 0.5, 22), offset: 0.35 }, luz(0, 0, 0)], { duration: BRILHO, easing: "ease-in-out" });
}
