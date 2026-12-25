# Calendário anual — design

Data: 2026-12-26. Estado: **por aprovar** (decisão do utilizador já tomada: provas sem fonte oficial entram com fonte secundária marcada). Passo seguinte (depois de aprovado): plano de implementação.

## Intenção e porquê
O jogador quer um calendário **anual de verdade**, para que as contratações durem mais tempo e a condição dos ciclistas varie ao longo do ano. Hoje a época são 8 provas seguidas ("prova 3 de 8"), a **forma** está fixa em 70, a **moral** em 50 e só a fadiga varia. Com datas reais, os dias entre provas passam a contar (recuperação, forma, lesões) e os contratos passam a medir-se em anos civis.

## Objetivos
- Todas as **provas de um dia do WorldTour masculino de 2026**, com data real (21 provas).
- Recuperação, forma, moral e lesões que dependem dos **dias** entre provas.
- Contratos que acabam a **31 de dezembro**; "3 épocas" são 3 anos civis completos.
- Duas **janelas de mercado**: inverno (a atual pré-época) e verão (agosto).
- Menu Calendário por meses, com provas, janelas e fim de contratos.

## Não-objetivos
- Corridas por etapas e Grandes Voltas (precisam de motor novo: classificação geral, etapas encadeadas); provas femininas; ProSeries/Continental.
- Negociação com contraofertas, animações, "simular corrida", mais espaço nos comentários, visto verde ao cumprir objetivo: são pedidos do mesmo feedback, mas **outros blocos** (cada um com a sua spec ou tarefa).
- Avançar dia a dia no ecrã: o jogo continua a avançar de prova em prova.

## Anti-objetivos
- Inventar dados: os percursos vêm das **fontes oficiais** (organizador/UCI) recolhidas em `2026-12-26-percursos-2026-fontes.md`. Onde só há fonte secundária ou nada, o percurso é marcado como tal, e o que falta é pedido ao utilizador (nunca preenchido de memória).
- Fazer a UAE ainda mais forte ou o dinheiro explodir: com 21 provas em vez de 8, prémios e objetivos têm de ser recalibrados (teste medido).

## As provas (fonte: Wikipedia, "2026 UCI World Tour", cruzada com o calendário da Domestique Cycling; distâncias não constam em nenhuma)
| # | Prova | Data 2026 | Já existe |
|---|---|---|---|
| 1 | Cadel Evans Great Ocean Road Race | 1 fev | não |
| 2 | Omloop Het Nieuwsblad | 28 fev | não |
| 3 | Strade Bianche | 7 mar | sim |
| 4 | Milano-Sanremo | 21 mar | sim |
| 5 | Tour of Bruges (Great Sprint Classic) | 25 mar | não |
| 6 | E3 Saxo Classic | 27 mar | não |
| 7 | Gent-Wevelgem | 29 mar | não |
| 8 | Dwars door Vlaanderen | 1 abr | não |
| 9 | Volta à Flandres | 5 abr | sim |
| 10 | Paris-Roubaix | 12 abr | sim |
| 11 | Amstel Gold Race | 19 abr | sim |
| 12 | La Flèche Wallonne | 22 abr | sim |
| 13 | Liège-Bastogne-Liège | 26 abr | sim |
| 14 | Eschborn-Frankfurt | 1 mai | não |
| 15 | Copenhagen Sprint | 14 jun | não |
| 16 | Donostia San Sebastián Klasikoa | 1 ago | não |
| 17 | ADAC Cyclassics (Hamburgo) | 16 ago | não |
| 18 | Bretagne Classic | 30 ago | não |
| 19 | GP Cycliste de Québec | 11 set | não |
| 20 | GP Cycliste de Montréal | 13 set | não |
| 21 | Il Lombardia | 10 out | sim |

13 percursos novos e revisão dos 8 existentes (construídos antes com estimativas). Os dados de cada prova, com URL e estado (oficial/secundário/em falta), estão em `docs/superpowers/specs/2026-12-26-percursos-2026-fontes.md`. Ressalvas: as duas fontes diferem no nome de uma prova (Tour of Bruges / Great Sprint Classic); as datas do GP Québec/Montréal diferem (10 e 12 contra 11 e 13 de setembro) e devem ser confirmadas antes de fixar.


**Regra de proveniência (decidida pelo utilizador).** Todas as 21 provas entram no calendário. Cada percurso e cada campo tem uma etiqueta de origem em `src/courses2026.js`: `fonte: 'oficial'` ou `'secundária'`, e por campo `estimado: true` quando o valor não existe em nenhuma fonte lida. Provas com fonte secundária: Volta à Flandres, Dwars door Vlaanderen, Omloop, Gent-Wevelgem, E3 Saxo, Tour of Bruges e Great Ocean Road (percurso de 2026). Onde falta o comprimento ou o declive de uma subida (por exemplo a maioria das subidas do E3, Omloop, Gent-Wevelgem e Dwars; Turchino e Capos; Colle dei Pasta e Berbenno; declives da Bretagne), o motor usa um valor genérico do tipo de subida **marcado `estimado`**; esses campos aparecem listados no código e na documentação, e substituem-se quando houver fonte. Quando duas fontes discordam, prevalece a oficial. O ecrã de Calendário/Briefing mostra uma nota "dados do percurso: oficiais" ou "parcialmente secundários/estimados". O documento `2026-12-26-percursos-2026-fontes.md` é a referência.

## Abordagens consideradas
- **A. Dia a dia:** o jogo avança um dia de cada vez, com agenda diária. Mais fiel, mas obriga a um ecrã de avanço, muitos dias sem decisão e uma simulação 20 vezes maior.
- **B. De prova em prova, com os dias de intervalo aplicados em bloco (escolhida):** cada prova tem data; ao passar de uma prova à seguinte o jogo aplica os dias de intervalo de uma vez (recuperação, forma, moral, lesões, mercado de verão). Mantém o fluxo atual do Painel e dá o realismo pedido.
- **C. Só datas de enfeite:** guardar a data mas manter tudo por prova. Mais barato, mas não faz a condição variar com o tempo, que era o ponto.

## Desenho (abordagem B)

**Tempo.** O jogo guarda `game.date` (dia do ano da época). Cada entrada do calendário passa a ter `date`. A época `season` é um ano civil (2026, 2027, …). Antes da primeira prova (1 de fevereiro) está a pré-época (mercado de inverno). O Painel mostra "hoje: data · próxima prova em N dias".

**Dias de intervalo.** `advanceTo(game, date)` aplica, para cada ciclista, os dias decorridos:
- **Fadiga:** recupera por dia (`fadiga × carry^dias`), com o `carry` atual convertido de "por prova" para "por dia" de forma que o desgaste médio fique parecido; semanas com provas coladas (E3, Gent-Wevelgem, Dwars e Flandres entre 25 de março e 5 de abril) acumulam fadiga.
- **Forma:** aproxima-se de um alvo (≈ 70 + efeito do nível de treino − penalização por fadiga alta) a uma taxa por dia; correr com fadiga baixa sobe a forma, descansar demais desce-a um pouco. Intervalo [30, 100].
- **Moral:** sobe com bons resultados e convocatória, desce com maus resultados ou ficar fora das provas, e regressa lentamente a 50. Intervalo [0, 100].
- **Lesões:** passam a durar **dias** (hoje 1–3 provas); ficam disponíveis quando os dias acabam.
- O treino (ganhos por prova) mantém-se por prova; quem não corre treina a metade, como já está.
Todas as taxas e durações são estimativas minhas, marcadas no código e na documentação.

**Contratos.** `contractEnd` passa a significar o ano civil em que o contrato acaba (a 31 de dezembro). Comprar, renovar e a lógica das rivais continuam a trabalhar em anos; a diferença é que a época é um ano completo, por isso um contrato de 3 épocas dura 3 anos de 21 provas.

**Janelas de mercado.**
- **Inverno:** a pré-época atual (depois da última prova de outubro até 1 de fevereiro): renovar, livres, outras equipas, vender, e a ronda das rivais.
- **Verão:** de 1 a 15 de agosto (a San Sebastián é a 1 de agosto). O Mercado abre com limite de **2 movimentos** do jogador e uma ronda curta das rivais (1 compra cada, no máximo). Os preços e a regra dos plantéis (16–24, pelo menos 8 roladores/gregários) mantêm-se.
- Fora das janelas o Mercado é só de consulta (como já fizemos).
Nota: as regras reais mudaram em 2024 (duas janelas de registo, uma de 1 a 15 de agosto com efeito imediato e outra de 15 de outubro a 31 de dezembro para o ano seguinte). Não confirmei o regime de 2026: as janelas do jogo são uma **simplificação assumida**.

**Calendário (menu).** Ecrã por meses, cada prova com data, nome, km e estado (vencedor, o teu melhor, próxima), mais as janelas de mercado e a data em que acabam os contratos do teu plantel.

**Provas novas e revistas.** 21 percursos em `src/courses2026.js` com o mesmo formato dos atuais (segmentos, `pace` calibrado), construídos a partir do documento de fontes: distância, subidas (posição, comprimento, declive) e setores de pavé/terra como o organizador os publica. Provas só com dados secundários (Flandres, Dwars, Omloop, Gent-Wevelgem, E3, Bruges, Québec, Montréal) usam esses dados e ficam marcadas `fonte: 'secundária'`; as sem dados (por exemplo comprimentos em falta) não se inventam: ficam em falta até haver fonte. Cada uma entra no `tests/balance2026.test.js` (tempo do vencedor perto do real, líder forte contra fraco).

**Recalibração com 21 provas.** Os prémios por prova baixam proporcionalmente (a meta é o mesmo rendimento por época que hoje, medido), os objetivos de resultado passam a escalar com o número de provas (por exemplo vitórias 1/2/3 passam a 2/4/6 para a equipa mais forte) e a calibração dos níveis (`tests/objetivosNiveis.test.js`) volta a ser medida. O orçamento e o teto/piso mantêm-se.

**Gravação.** Passa à versão 7; as gravações antigas não carregam (o menu avisa, como antes).

## Fica ao critério de quem implementa (e deve ficar registado)
Os valores exatos das taxas diárias, durações de lesão, forma-alvo e moral; a escolha do nome quando as fontes diferem; a duração dos ecrãs; como mostrar a data no Painel.

## Revisão: o que mais pode correr mal
- Uma equipa com poucos ciclistas disponíveis depois de uma semana de provas coladas (lesões + fadiga) tem de conseguir convocar 7 + líder; o jogo deve avisar em vez de bloquear.
- Pré-época depois do despedimento (propostas de outras equipas) continua a funcionar com o novo ano civil.
- Janela de verão: não deixar o plantel abaixo de 16 nem acima de 24, nem sem 8 roladores/gregários.
- O mesmo ciclista transferido duas vezes no mesmo ano (inverno e verão) não deve acontecer nas rivais (regra `moved` já existente, a estender ao ano).
- Tempo de execução dos testes automáticos com 21 provas por época (a suite completa já demora ~3 min; os testes de 10 épocas triplicam).
