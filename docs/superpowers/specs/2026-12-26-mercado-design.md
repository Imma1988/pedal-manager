# Mercado de transferências e contratos (passo 4) — desenho

## Porquê
A reserva acumula-se sem destino (a UAE chega a ~200 M€ em 6 épocas) e os plantéis são fixos. Este passo dá destino ao dinheiro e faz o pelotão mudar de época para época: contratos que acabam, compras, vendas, e rivais que também negociam.

## Decisões do utilizador
- **Mercado com contratos** (duração e renovação), preço fixo, sem negociação nem contraofertas.
- **Rivais também negociam** (entre si e com os livres), não só repõem plantel.

## Âmbito
Contratos de 1 a 3 épocas; renovações; lista de livres; compra a outras equipas; venda; ronda automática das equipas rivais; relatório de movimentos; gravação v5.

Fora de âmbito: negociação/contraofertas, empréstimos, cláusulas de rescisão, finanças detalhadas dos rivais (só um orçamento de mercado simples), equipas fictícias.

## Regras (valores de jogo, estimativas minhas)
- **Contrato:** cada ciclista tem `contractEnd` (última época com contrato). Gerado por regra determinística na criação do jogo (1 a 3 épocas, semente). Rookies saem com 3 épocas. **Minha decisão:** o salário continua a ser `salaryOf` do nível atual (sem salário fixo no contrato), para não duplicar estado.
- **Valor de mercado:** `price = 3 × salaryOf × fatorIdade × fatorPotencial`. Idade ≤ 23 sobe, ≥ 33 desce; potencial escondido só conta para o preço (não é mostrado). Vender ao jogador dá **80 %** do preço.
- **Pré-época do jogador** (novo ecrã Mercado, antes do treino): separadores **Renovações** (teus com contrato a acabar; escolhes 1, 2 ou 3 épocas; quem não renovas vai para os livres), **Livres**, **Outras equipas**, **Vender**. Comprar pede reserva ≥ preço; limite de plantel **16 a 24**, e o plantel tem de continuar a permitir convocatória (pelo menos 8 entre rolador e gregário, como já testado). O líder de cada equipa rival é intransferível.
- **Ronda das rivais** (corre quando o jogador confirma "Começar época", determinística pela semente; as rivais agem da mais fraca para a mais forte):
  1. Renovam os que acabam contrato e valem a pena (relação força/salário acima de um limiar); os outros vão para os livres.
  2. Repõem o plantel até 20 com os melhores livres da especialidade em falta.
  3. Até 2 compras por época a outras rivais para melhorar o ponto mais fraco do plantel, se o orçamento de mercado aguentar (`budgetForRank − folha + reserva`); vendem quem sobra quando a folha passa do orçamento.
  4. **Não compram ciclistas ao jogador** (o jogador só perde ciclistas por venda sua ou fim de contrato).
- **Dinheiro das rivais:** cada rival tem `reserve` própria (começa em 0). Compra desconta, venda soma; nunca negativa (mesma regra de défice coberto).
- **Despedimento:** ao aceitar uma proposta (`acceptOffer`), a equipa nova traz os seus contratos; o mercado abre na pré-época dessa equipa.
- **Relatório:** o Painel mostra no início da época os movimentos relevantes (as tuas entradas/saídas, as 5 maiores transferências entre rivais).

## Abordagens consideradas
1. **Ronda das rivais ao confirmar a pré-época (escolhida):** o jogador decide primeiro, depois as rivais; simples, determinístico, sem ordem de leilão.
2. Ronda antes do jogador: o jogador vê um mercado já depurado e fica sempre atrás.
3. Mercado contínuo durante a época: mais vivo, mas obriga a ecrãs e regras de janela que não valem o custo agora.

## Critérios de qualidade
- Tamanhos de plantel das rivais sempre em 18–22; composição válida (convocatória possível) em todas as equipas, em 10 épocas.
- A UAE já não acumula reserva sem fim (em 6 épocas, reserva final claramente abaixo dos ~206 M€ atuais quando o jogador gasta de forma razoável; medir com um comprador automático simples).
- A força das equipas rivais não colapsa nem explode: o intervalo entre a mais forte e a mais fraca fica estável (±15 % do inicial) em 10 épocas.
- Equilíbrio das corridas (`balanceReal`) mantém-se; testes de evolução continuam válidos.
- Gravação v5; versões antigas pedem novo jogo (como já acontece).

## A deixar ao construtor
Limiares exatos (renovar rival, fator idade/potencial), forma do ecrã, texto do relatório, nomes de funções (`src/market.js` puro, sem React).
