# Marcação

PWA de metas diárias em HTML, CSS e JavaScript puro. Veja o README.md para a estrutura e as decisões.

## Contexto
- Site estático que funciona como PWA: abre no Safari e pode ser instalado na tela inicial do iPhone. Não é app nativo nem vai para a App Store.
- Hospedagem: Cloudflare Pages, na raiz do domínio.
- Versão 1: só o Mateus usa, com dados no localStorage. Login, Supabase e grupos vêm depois.
- JavaScript puro, sem framework e sem etapa de build.
- A meta só tem dois estados: marcada ou não marcada.
- Arquivar uma meta interrompe a sequência. É intencional, não corrija.
- Cada período da meta pode ter `dias` (0 = domingo a 6 = sábado). Sem `dias`, vale todo dia: dados e backups antigos dependem disso.
- Folga é diferente de falha, de dia futuro e de meta arquivada: não entra no total e não quebra a sequência. Mantenha essa diferença nas telas e no leitor de tela.
- Para mudar períodos, use `novoPeriodo` e `mudarDias` (`calculos.js`). O passado de uma meta nunca muda.

## Interface
- Telas: Início, Linha do tempo (Dia, Semana, Mês), Metas, Detalhe da meta e Ajustes. O + abre a janela Nova meta.
- Referência visual aprovada: `../telas-referencia` (arquivos `.dc.html`). São protótipos: não copie o código nem altere a pasta.
- Tema único escuro. Use as variáveis de cor do `style.css`, que têm nome de função (`--destaque`, `--certo`).
- Confira em 390px, com nome longo e 10 metas: sem rolar para o lado, botões de 44px e contraste de 4,5:1.
- Telas largas (900px ou mais) ficam em um só `@media` no fim do `style.css`. Abaixo disso, nada pode mudar. Confira também em 900 e 1920px.
- Não use `alert` nem `confirm`.
- Não mude o formato dos dados salvos (`marcacao-v1`) nem a regra da meia-noite: o toque vale para o dia que estava na tela.

## Regras
- Faça mudanças pequenas, uma por vez.
- Explique o que vai mudar e por quê antes de alterar.
- Rode `npm test` depois de cada mudança e mostre o resultado.
- Não instale bibliotecas nem faça commit sem o Mateus pedir.
- Não implemente `melhorSequencia`: essa parte é do Mateus. O lugar dela na tela está marcado com um comentário em `telaDetalhe`, no `app.js`.
