# Marcação

App de metas diárias que roda no navegador e pode ser instalado na tela inicial do iPhone (PWA).
Feito com HTML, CSS e JavaScript puro, sem framework.

## Rodar no computador
    npm start    # abre em http://localhost:8000 (precisa de Python 3)
    npm test     # testa as regras (precisa de Node 22 ou mais novo)

## Onde fica cada coisa
| Arquivo | O que faz |
|---|---|
| `calculos.js` | Regras: datas, porcentagem, sequência, planilha da semana e links |
| `dados.js` | Onde os dados são salvos |
| `app.js` | Telas e cliques |
| `animacao.js` | Animação da barra do dia no gráfico do Início |
| `sw.js` | Faz o app abrir sem internet |
| `testes/` | Testes automáticos das regras |

## Telas
| Endereço | O que mostra |
|---|---|
| `#inicio` | Gráfico de 7 dias ou 12 semanas, metas de hoje e a meta que precisa de atenção |
| `#linha-do-tempo` | Dia, Semana (planilha de domingo a sábado) e Mês |
| `#metas` | Metas ativas e arquivadas |
| `#meta/id` | Detalhe: sequência, calendário do mês, editar nome e dias, arquivar e excluir |
| `#ajustes` | Backup, desfazer, dados ilegíveis e dados de exemplo |

O botão + abre a janela Nova meta em qualquer tela. Os links antigos continuam funcionando:
`#hoje` abre o Dia, `#mes` abre o Mês e `#evolucao` abre o Início.

## Decisões
- Cada meta tem só dois estados: marcada ou não. O app não interpreta o texto da meta.
- Dá para corrigir até 7 dias atrás. A marca feita depois fica identificada.
- Cada meta guarda os períodos em que valeu, então mudar as metas não altera o histórico.
- Cada meta vale nos dias da semana escolhidos (`dias` no período, de 0 = domingo a 6 = sábado). Período sem `dias` vale todo dia, como nos dados antigos.
- Folga não conta como falha: fica fora do check-in e do total, e a sequência passa por cima dela. Marca já feita em dia de folga continua valendo.
- Mudar os dias fecha o período atual e abre outro a partir de hoje, então o passado não muda.
- O que falta marcar hoje não conta como falha até o dia acabar. Por isso, na planilha, hoje fica em branco, e não com ✗.
- O toque vale para o dia que estava na tela, mesmo que a data tenha virado.
- Na Semana e no Mês, dia sem nenhuma marca fica em branco, mas conta na porcentagem.
- Ao marcar ou desmarcar no Início, a barra do dia anima a partir da altura que estava na tela. Completar o dia solta mais partículas e um brilho. Durações, quantidades e cores ficam no topo de `animacao.js`. Com "Reduzir movimento" ligado, a barra muda direto.
- "Precisa de atenção" só aparece com 7 dias ou mais com alguma marca.

## Próximos passos
- [ ] Mateus: criar `melhorSequencia(estado, id)` em `calculos.js`, com teste, pulando a folga como `sequenciaAtual`, e mostrar no Detalhe da meta (há um comentário em `telaDetalhe`, no `app.js`)
- [ ] Mateus: criar um filtro de 7, 30 e 90 dias no gráfico do Início
- [ ] Publicar no Cloudflare Pages
- [ ] Login e banco no Supabase, com backup automático
- [ ] Grupos e ranks
