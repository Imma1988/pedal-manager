# Briefing: jogo de gestão de equipa de ciclismo

Contexto para continuar noutra conversa. Escreve em português de Portugal.
**Não escrever código até eu aprovar o desenho e o ponto de partida.**

## O que quero
Um jogo de gestão de uma equipa de ciclismo, ao estilo Pro Cycling Manager ou Football Manager. **Não quero o jogo da corrida em si** (simulador de pedalar). Gere-se a equipa entre corridas, e as corridas resolvem-se por simulação com intervenção tática minha.

## Decisões já tomadas
1. **Âmbito:** jogo completo (plantel, calendário, treino, finanças, mercado, táticas de corrida).
2. **Realismo:** equipas, ciclistas e corridas **reais** (nomes reais). Projeto pessoal, sem publicação por agora.
3. **Corridas:** mapa do percurso com a evolução da corrida, mais relato em texto. Posso dar ordens táticas ao longo do percurso.
4. **Plataforma e tom:** **página web**, com gravação local do progresso e exportação do ficheiro de gravação. Tom **intermédio**: poucos atributos bem pensados e muita clareza visual.
5. **Escala:** várias épocas com progressão a longo prazo.
6. **Versão 1:** uma só divisão, para depois evoluir.

## Desenho proposto (a aprovar)

### Âmbito da versão 1
- 1 divisão com cerca de 10 equipas reais de topo, uma delas a minha.
- 10 a 12 corridas por época: clássicas (Strade Bianche, Milano-Sanremo, Flandres, Paris-Roubaix, Liège) e uma pequena volta por etapas.
- Plantel de cerca de 20 ciclistas por equipa.
- Várias épocas com evolução, reformas, jovens talentos e contratos.
- Dados aproximados e editáveis, num ficheiro à parte (plantéis e níveis são estimativas, não oficiais).

### Ciclo de uma época
1. **Pré-época:** renovar contratos, contratar, definir o orçamento e os objetivos do patrocinador.
2. **Calendário:** antes de cada corrida escolho 7 ciclistas e o líder. Entre corridas, gere treino e recuperação.
3. **Corrida:** simulada com a minha intervenção tática.
4. **Fim de época:** balanço financeiro, evolução e envelhecimento, reformas, novos talentos e novo mercado.

### Ciclista (nível intermédio)
- 6 atributos: Montanha, Contrarrelógio, Sprint, Clássicas (colinas e pavé), Resistência, Descida.
- 3 estados que variam: Forma, Fadiga, Moral.
- Também tem idade, potencial, contrato e papel preferido (líder, gregário ou sprinter).

### Corrida tática
- Percurso como sequência de troços (plano, colinas, pavé, subida, descida, final), com mapa e perfil de altimetria. Os ciclistas aparecem como pontos a avançar.
- O tempo corre automaticamente com relato em texto. A corrida pausa nos momentos-chave (antes de uma subida difícil, nos últimos 30 km). Posso também pausar e acelerar quando quiser.
- Ordens simples, a qualquer momento:
  - gregários: controlar o pelotão, proteger o líder, ir para a fuga ou poupar-se;
  - líder: seguir as rodas, atacar agora ou esperar pelo sprint;
  - intensidade geral do esforço.
- Resultado por simulação de troço: energia gasta, Fadiga, vento, quedas e táticas das outras equipas.

### Finanças e mercado (simples nesta fase)
- Rendimentos: patrocínio, prémios de corrida, vendas. Despesas: salários e treino.
- Mercado: ciclistas livres e de outras equipas, com ofertas e contraofertas.

### Ecrãs principais
Painel da equipa, plantel e ficha do ciclista, calendário, preparação da corrida, ecrã da corrida (mapa, relato e ordens), mercado e finanças.

### Ordem de construção proposta
1. **Motor de corrida** (a parte mais arriscada): 10 equipas fictícias e um percurso, para testar se as ordens táticas se sentem bem.
2. Dados reais: equipas, ciclistas e corridas.
3. Plantel, calendário e preparação da corrida.
4. Épocas completas: evolução, contratos e mercado.
5. Finanças e acabamento visual.

## Por decidir
- Se o desenho está bem ou se quero cortar ou mudar partes.
- Se começamos pelo passo 1 (motor de corrida).

## Nota sobre trabalho anterior
Houve um protótipo de **simulador de corrida** (pseudo-3D, em `/home/user/cycling-sim/index.html`). Foi posto de lado porque não é o que quero. Não usar.
