# Marcação

App de metas diárias que roda no navegador e pode ser instalado na tela inicial do iPhone (PWA).
Feito com HTML, CSS e JavaScript puro, sem framework.

## Rodar no computador
    npm start    # abre em http://localhost:8000 (precisa de Python 3)
    npm test     # testa as regras (precisa de Node 22 ou mais novo)

## Onde fica cada coisa
| Arquivo | O que faz |
|---|---|
| `calculos.js` | Regras: datas, porcentagem, sequência |
| `dados.js` | Onde os dados são salvos |
| `app.js` | Telas e cliques |
| `sw.js` | Faz o app abrir sem internet |
| `testes/` | Testes automáticos das regras |

## Decisões
- Cada meta tem só dois estados: marcada ou não. O app não interpreta o texto da meta.
- Dá para corrigir até 7 dias atrás. A marca feita depois fica identificada.
- Cada meta guarda os períodos em que valeu, então mudar as metas não altera o histórico.
- O que falta marcar hoje não conta como falha até o dia acabar.

## Próximos passos
- [ ] Mateus: criar `melhorSequencia(estado, id)` em `calculos.js`, com teste, e mostrar em Evolução
- [ ] Mateus: criar um filtro de 7, 30 e 90 dias em Evolução
- [ ] Publicar no Cloudflare Pages
- [ ] Login e banco no Supabase, com backup automático
- [ ] Grupos e ranks
