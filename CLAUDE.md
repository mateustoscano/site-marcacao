# Marcação

PWA de metas diárias em HTML, CSS e JavaScript puro. Veja o README.md para a estrutura e as decisões.

## Contexto
- Site estático que funciona como PWA: abre no Safari e pode ser instalado na tela inicial do iPhone. Não é app nativo nem vai para a App Store.
- Hospedagem: Cloudflare Pages, na raiz do domínio.
- Versão 1: só o Mateus usa, com dados no localStorage. Login, Supabase e grupos vêm depois.
- JavaScript puro, sem framework e sem etapa de build.
- A meta só tem dois estados: marcada ou não marcada.
- Arquivar uma meta interrompe a sequência. É intencional, não corrija.

## Regras
- Faça mudanças pequenas, uma por vez.
- Explique o que vai mudar e por quê antes de alterar.
- Rode `npm test` depois de cada mudança e mostre o resultado.
- Não instale bibliotecas nem faça commit sem o Mateus pedir.
- Não implemente `melhorSequencia`: essa parte é do Mateus.
