# Finanças, patrocinador e despedimento (passo 3) — desenho

## Intenção e porquê
Hoje o jogo não tem consequências fora das corridas: não há dinheiro, objetivos nem risco de perder o lugar. Este passo dá peso às decisões entre épocas: um orçamento com uma escolha real, um patrocinador que exige resultados e a possibilidade de ser despedido sem o jogo acabar. O mercado (passo 4) usará a reserva que aqui se acumula.

## Decidido pelo utilizador
- **Opção 2, orçamento com uma decisão:** antes de cada época o jogador escolhe o nível de treino; o que sobra do orçamento é a reserva para o mercado.
- Do desenho anterior (aprovado): objetivos avaliados no fim de cada época, que afetam o orçamento seguinte; falhar muito leva ao despedimento; depois do despedimento há propostas de outras equipas conforme a reputação e há sempre pelo menos uma de uma equipa mais fraca.

## Objetivos
- **Orçamento da época** em "M€" de jogo (valores estimados, não reais), vindo do patrocinador.
- **Despesas:** salários (estimados por ciclista a partir do nível; sem contratos neste passo) e custo do nível de treino.
- **Prémios por prova** à equipa, conforme as posições dos seus ciclistas.
- **Decisão pré-época:** nível de treino `básico`, `normal` ou `intensivo`. Só se pode escolher o que o orçamento paga. Efeito: taxa de treino ×0,7 / ×1 / ×1,4 e recuperação de fadiga mais rápida no intensivo (`carry` 0,6 / 0,5 / 0,4). O que sobra (orçamento − salários − treino) é a **reserva**, que transita entre épocas.
- **Objetivos do patrocinador:** dois por época, adequados à força da equipa. Para a UAE: top 2 na classificação de equipas e pelo menos 2 vitórias. Para as outras equipas, objetivos proporcionais à posição esperada. Avaliados no fim da época.
- **Orçamento seguinte:** os dois cumpridos ×1,15; um ×1; nenhum ×0,85.
- **Reputação de treinador:** 0 a 100, começa em 70. No fim de cada época: dois objetivos cumpridos +10, um −5, nenhum −20 (limites 0 e 100).
- **Despedimento:** reputação ≤ 30 no fim da época (duas épocas seguidas a falhar os dois objetivos). Surgem 3 propostas de outras equipas escolhidas pela reputação, sempre com pelo menos uma de uma equipa mais fraca; o jogador escolhe e passa a gerir essa equipa (o plantel dela, o orçamento à medida da equipa, a reputação reposta a 50). O jogo nunca acaba.

## Não-objetivos
Contratos, contratações, vendas, ofertas e contraofertas, empréstimos, finanças dos rivais, equipas fictícias.

## Anti-objetivos
Um ecrã de finanças pesado (a decisão pré-época cabe num toque, com uma sugestão por omissão: o nível `normal`); dinheiro que fique negativo ou bloqueie o jogador; despedimentos injustos logo na primeira época.

## Restrições e decisões minhas (a rever)
- Unidade "M€", valores todos estimados por mim; marcados como tal. Sem figuras reais verificadas.
- Salário estimado = função do nível do ciclista (escalões altos pagam muito mais); calibrado para que, ao nível `normal`, a UAE tenha reserva positiva e as equipas mais fracas apertem.
- O orçamento de cada equipa vem de uma tabela inicial por força da equipa (UAE no topo). Só o orçamento da equipa do jogador é simulado.
- Gravação passa à versão 4 (gravações antigas avisam, como já acontece).
- Mudar de equipa depois do despedimento muda `playerTeamId`; focos de treino do plantel novo ficam como estão.

## Ecrãs
- **Painel:** mostra orçamento, reserva e objetivos da época em curso, com progresso.
- **Pré-época (novo):** nível de treino, custos, reserva prevista, objetivos do patrocinador; "Começar época".
- **Fim de época:** objetivos cumpridos, variação de reputação e orçamento seguinte; se despedido, passa às propostas.
- **Propostas (novo):** 3 equipas com nome, força e orçamento; escolher uma.

## Abordagens consideradas
- 1. Dinheiro só como resultado: simples, mas sem nada para gastar neste passo.
- **2. Orçamento com uma decisão (escolhida pelo utilizador).**
- 3. Só objetivos e reputação: o mais leve, mas deixa o dinheiro todo para o passo 4.

## Deixado ao construtor
Fórmulas exatas de salário, prémios e orçamentos iniciais (medir com várias épocas para que a UAE sobreviva em `normal` e uma equipa fraca aperte), texto e aspeto dos ecrãs, regra exata dos objetivos para as outras equipas.
