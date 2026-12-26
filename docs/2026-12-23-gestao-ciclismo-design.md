# Jogo de gestão de equipa de ciclismo — desenho

Data: 2026-12-23. Idioma do jogo e da documentação: português de Portugal.

## Intenção e porquê
Um jogo de gestão de uma equipa de ciclismo ao estilo Pro Cycling Manager / Football Manager, para uso pessoal. O prazer central é o ciclo "decidir, ver o resultado, decidir outra vez": gerir a equipa entre corridas e influenciar cada corrida com ordens táticas, sem controlar o pedalar. Projeto pessoal, sem publicação por agora.

## Objetivos
- Jogo completo: plantel, calendário, treino, finanças, mercado, táticas de corrida.
- Equipas, ciclistas e corridas reais (nomes reais).
- Várias épocas com progressão a longo prazo (evolução, envelhecimento, reformas, jovens talentos, contratos).
- Corrida com mapa esquemático do percurso e perfil de altimetria, ciclistas como pontos a avançar, relato em texto e ordens táticas a qualquer momento.
- Tom intermédio: poucos atributos bem pensados, muita clareza visual.

## Não-objetivos
- Simulador de pedalar (houve um protótipo pseudo-3D, `cycling-sim/index.html`, posto de lado: **não usar**).
- Publicação, contas online, multijogador.
- Mapas geográficos reais ou traçados GPS na versão 1.
- Dados oficiais: plantéis e níveis são estimativas minhas, aproximadas e editáveis.

## Anti-objetivos (falha mesmo que "funcione")
- Corridas em que as ordens não se sentem (resultado igual com ou sem intervenção).
- Resultados que o jogador não consegue explicar (o relato tem de dizer porquê).
- Muitos atributos e menus que escondem as decisões.

## Restrições
- **React Native com Expo** (decisão final do utilizador, que revoga o pedido anterior de página web simples). O motor de corrida em `src/` fica em JavaScript simples e não importa nada de React Native nem do Expo.
- Gravação local do progresso no armazenamento da app (AsyncStorage) e exportação/importação do ficheiro de gravação em JSON.
- Dados do jogo (equipas, ciclistas, corridas) num ficheiro à parte, editável.
- Código do motor separado do ecrã: um módulo sem dependências da página, que também corre fora do navegador, para simular muitas corridas e equilibrar.

## Abordagens consideradas (motor de corrida)
- **A. Cada ciclista por si**, passo a passo, com os grupos a nascer das velocidades. Mais realista; ordens difíceis de traduzir, difícil de equilibrar e de explicar.
- **B. Só grupos** (fuga, pelotão, grupetto) com eventos probabilísticos. Simples e legível; os ciclistas individuais perdem importância.
- **C. Híbrido — escolhida.** Cada ciclista tem energia e esforço próprios, a corrida avança em passos de 1 km, os grupos formam-se por regra (quem aguenta o ritmo fica; quem não aguenta cai). As ordens alteram esforço e papel. Só a minha equipa e as rivais relevantes são simuladas em detalhe; o resto do pelotão em bloco. Escolhida porque cada ciclista conta, as ordens têm efeito visível e o relato sai da própria simulação.

## Âmbito da versão 1
- 1 divisão, ~10 equipas reais de topo (uma é a minha), ~20 ciclistas por equipa.
- 8 a 10 clássicas por época (Strade Bianche, Milano-Sanremo, Flandres, Paris-Roubaix, Liège e semelhantes). **Sem volta por etapas na versão 1** (decisão do utilizador).
- Várias épocas encadeadas.

## Ciclo de uma época
1. **Pré-época:** renovar contratos, contratar, definir orçamento e objetivos do patrocinador.
2. **Calendário:** antes de cada corrida escolho 7 ciclistas e o líder; entre corridas gere treino e recuperação.
3. **Corrida:** simulada com a minha intervenção tática.
4. **Fim de época:** balanço financeiro, evolução e envelhecimento, reformas, novos talentos, novo mercado.

## Ciclista
- 6 atributos: Montanha, Contrarrelógio, Sprint, Clássicas (colinas e pavé), Resistência, Descida.
- 3 estados variáveis: Forma, Fadiga, Moral.
- Idade, potencial, contrato, papel preferido (líder, gregário, sprinter).

## Corrida tática
- Percurso = sequência de troços (plano, colinas, pavé, subida, descida, final), com perfil de altimetria; mapa esquemático (linha estilizada) com pontos a avançar.
- Passos de 1 km. Tempo automático com relato em texto; pausa automática nos momentos-chave (antes de subida difícil, últimos 30 km); posso pausar e acelerar quando quiser.
- Ordens, a qualquer momento:
  - gregários: controlar o pelotão, proteger o líder, ir para a fuga, poupar-se;
  - líder: seguir as rodas, atacar agora, esperar pelo sprint;
  - intensidade geral do esforço.
- A simulação considera energia gasta, Fadiga, vento, quedas e táticas das outras equipas.

## Finanças e mercado (simples)
- Receitas: patrocínio, prémios, vendas. Despesas: salários e treino.
- Mercado: livres e de outras equipas, com ofertas e contraofertas.

## Ecrãs
Painel da equipa, plantel e ficha do ciclista, calendário, preparação da corrida, ecrã da corrida (mapa, relato, ordens), mercado, finanças.

## Ordem de construção
1. **Protótipo do motor de corrida** (descartável): 10 equipas fictícias, um percurso, ordens táticas — para testar se as ordens se sentem bem. Só passa para o jogo se passar este teste.
2. Dados reais: equipas, ciclistas, corridas.
3. Plantel, calendário e preparação da corrida.
4. Épocas completas: evolução, contratos, mercado.
5. Finanças e acabamento visual.

## Decisões minhas (a rever)
- Mapa esquemático em vez de geográfico (evita depender de traçados GPS).
- Dados em JSON editável; estimativas minhas, que podem estar desatualizadas.
- Motor em JavaScript simples (módulos ES) e testes com Jest em Node; interface em React Native (Expo). Versões exatas dos pacotes confirmadas na documentação atual no momento da execução.

## Chamadas minhas depois da revisão (a rever)
- **Critério de passagem do protótipo:** com as mesmas equipas e o mesmo percurso, em 500 corridas simuladas, dar boas ordens (por exemplo, poupar o líder e fazer os gregários controlar antes da subida decisiva) deve subir a probabilidade de vitória do meu líder em pelo menos 10 pontos percentuais face a não dar ordens; ordens más devem descê-la de forma semelhante. Ajustável depois de ver os números.
- **Detalhe vs. bloco:** simulo em detalhe a minha equipa e as 3 rivais mais fortes por corrida; o resto do pelotão em bloco. Um ciclista do bloco passa a detalhado quando entra numa fuga ou ataca; o bloco não ganha corridas. As equipas rivais decidem ordens por regras simples (equipa com líder forte controla, a outras vão para a fuga).
- **O que vejo na corrida:** os grupos, as diferenças de tempo e os meus ciclistas por inteiro; ataques e fugas rivais são anunciados no relato. O motor regista a causa de cada evento, para o relato poder explicar.
- **Entre corridas:** versão mínima: treino com 3 opções (foco, recuperação, descanso), lesões raras, evolução guiada pelo potencial com um pouco de acaso, contratos com salário e duração, IA no mercado com regras simples. Sem limite salarial na versão 1.
- **Dados:** eu produzo o primeiro rascunho dos ~200 ciclistas e dos percursos a partir do que sei, com escala de 1 a 100 em cada atributo, e marco-os como estimativas. Percursos são sequências de troços com quilómetros e inclinações aproximadas.
- **Ecrã (corrigido por si):** tem de funcionar **no telemóvel**, em vertical e com toque. Desenho pensado primeiro para o telemóvel; o ecrã da corrida tem de ser legível num ecrã pequeno (mapa/perfil em cima, relato no meio, ordens em botões grandes em baixo).

## Decisões do utilizador depois da revisão
- **Volta por etapas:** fora da versão 1. Versão 1 só com clássicas (a volta entra depois).
- **Objetivos do patrocinador:** avaliados no fim de cada época; afetam o orçamento da época seguinte. Falhar muito pode levar ao **despedimento**.
- **Despedimento sem fim de jogo (minha proposta para concretizar):** o jogador tem uma reputação de treinador, que sobe e desce com os resultados. Depois de despedido, passa a um "mercado de treinadores": recebe propostas de outras equipas conforme a reputação. Há sempre pelo menos uma proposta, de uma equipa mais fraca, para o jogo nunca acabar. As equipas e plantéis das outras divisões podem ser fictícios na versão 1.
- **Alojamento (a decidir):** ver abaixo.

## Jogar fora de casa (decidido: telemóvel Android)
- **Desenvolvimento:** a app abre no telemóvel pelo Expo Go, ligado ao computador (`expo start`; com `--tunnel` também fora da rede de casa, mas o computador tem de estar ligado).
- **Uso diário:** compilação com o EAS do Expo que gera um **APK**, instalado diretamente no telemóvel, sem custos e sem lojas. Funciona sem o computador.
- **Verificação com a Argent:** precisa de um emulador Android (Android Studio) ou do telemóvel ligado por USB com `adb`. Fica como passo opcional até estar instalado.
- As gravações ficam no telemóvel e passam entre dispositivos pela exportação/importação de ficheiro. Uso pessoal, sem publicação em lojas.

## Deixado ao construtor
Fórmulas exatas de energia e velocidade, equilíbrio dos números, estrutura de ficheiros, aparência visual, formato exato do ficheiro de gravação.

## Estado atual (2026-12-25)
- **Feito — motor e corrida:** motor determinístico por semente (grupos, energia, fadiga, ordens), relato com causas, ecrã de corrida com pausa nos momentos-chave.
- **Feito — época e calendário (passo 1 da fase 2):** 8 clássicas com percursos replicados das rotas reais de 2026 (`src/courses2026.js`: Strade Bianche, Milano-Sanremo, Volta à Flandres, Paris-Roubaix, Amstel Gold Race, Flèche Wallonne, Liège-Bastogne-Liège, Il Lombardia), painel, resultado com pontos, classificação por equipas e ciclistas, fadiga mínima entre provas, gravação automática (Continuar / Novo jogo) e fim de época com "Nova época".
- **Percursos:** são estimativas construídas a partir de fontes públicas (km, subidas, pavé, setores de terra). Cada percurso tem `pace`, calibrado para o tempo do vencedor ficar perto do real. Estimativas assumidas: posições dos setores de Strade Bianche e do Turchino/Capi de Sanremo.
- **Equilíbrio:** `tests/balance2026.test.js` mede cada prova (líder forte contra líder fraco, tempo do vencedor, atrasos). No Lombardia e no Roubaix a força do líder pesa menos do que nas outras provas.
- **Feito — plantel e convocatória (passo 2a):** 10 equipas reais de 2026 com 20 ciclistas cada (`src/data/teams2026.js`); o jogador gere a UAE Team Emirates. Cada ciclista tem especialidade (trepador, sprinter, clássico, rolador, gregário) e atributos derivados por regra, com ajustes manuais nas estrelas. Antes de cada prova: Painel → Ver prova → Resumo → Convocatória (7 + líder, com sugestão automática) → Largar. As equipas rivais escolhem os 7 pela prova e pela condição (`src/lineup.js`). Gravação passa à versão 2 (as antigas não carregam; o menu avisa).
- **Dados reais:** nomes e equipas vêm de fontes públicas; anos de nascimento e especialidades não estão verificados; **os atributos são estimativas minhas**. Os plantéis mudam.
- **Equilíbrio com os plantéis reais** (`tests/balanceReal.test.js`): a UAE é a equipa mais forte e ganha em média ~70 % das provas com as ordens por omissão (Roubaix 0 %, o motor castiga o pavé). Ajuste de dificuldade fica para depois.
- **Feito — treino e evolução (passo 2b):** cada ciclista tem foco de treino (ecrã Plantel; "automático" treina o atributo principal da especialidade), potencial escondido (os jovens da tua equipa mostram só "alto/médio/baixo"), ganhos após cada prova (quem corre treina a metade), declínio por idade na Nova época, lesões por queda (1–3 provas; lesionado não é convocado) e reforma entre os 35 e os 40 anos (variável por ciclista) com entrada de um jovem fictício. Gravação v3. Estimativas minhas: ritmo de treino (0,45 pontos por prova no foco), declínio, probabilidade de lesão (8 % por queda).
- **Medido em 10 épocas (3 sementes):** a média global de atributos desce de 73,5 para ~71, os 7 melhores da UAE de 88,7 para 77–81 (as estrelas envelhecem e reformam-se), 5–22 reformas por época e ~0,6 lesões por prova.
- **Feito — finanças, patrocinador e despedimento (passo 3):** pré-época com uma decisão (nível de treino `básico` 0 / `normal` 1,5 / `intensivo` 3,5 M€; o treino muda o ritmo de evolução e a recuperação da tua equipa), orçamento do patrocinador por força da equipa (24 M€ para a mais forte, −1,6 por posição), salários por qualidade do ciclista, prémios por ciclista no top 10, dois objetivos por época (classificação de equipas e vitórias/pódios), reputação (começa a 70; +10, −5 ou −20), orçamento seguinte ×1,15 / ×1 / ×0,85, despedimento com reputação ≤ 30 e três propostas de outras equipas. A reserva (o que sobra) acumula para o mercado do passo 4; nunca fica negativa (o patrocinador cobre o défice). Gravação v4. Todos os valores são estimativas de jogo (M€).
- **Medido em 6 épocas automáticas** (`tests/financas.test.js`): a UAE cumpre os 2 objetivos todas as épocas e a reserva cresce muito (23 → 206 M€), o que confirma que a UAE é forte de mais e que o mercado (passo 4) tem de ser o sumidouro desse dinheiro; uma equipa fraca (10.ª) paga o nível normal em 5 de 6 épocas, com reserva de 1–2 M€ e reputação em queda lenta.
- **Feito — mercado e contratos (passo 4):** cada ciclista tem contrato de 1 a 3 épocas (`contractEnd`). Na pré-época o ecrã Mercado tem Renovar (1, 2 ou 3 épocas; quem não renovas sai para os livres), Livres (0,9× o preço), Outras equipas (1,0× o preço; o líder de cada rival é intransferível) e Vender (0,8×). Preço = 3 × salário × fator de idade × fator de potencial; plantel entre 16 e 24, com pelo menos 8 roladores/gregários. Quando confirmas "Começar época" (a partir da época 2) as rivais correm a sua ronda: renovam quem vale a pena, repõem o plantel a 20, fazem até 2 compras entre si com a reserva própria e libertam o excedente; nunca te compram ciclistas. O Painel mostra o relatório de movimentos. Gravação v5. Valores todos estimativas de jogo.
- **Calibração do passo 4 (medida em 10 épocas, `tests/mercado.test.js`):** o orçamento do patrocinador passa a ter teto de 30 M€ e piso de 5,76 M€, e os prémios por prova passam a metade (1,0 · 0,6 · 0,4 · 0,25 · 0,2 · 0,15 · 0,12 · 0,1 · 0,08 · 0,05): sem isto a reserva da UAE chegava a ~490 M€ mesmo com um comprador automático. Agora termina perto de 125 M€ (com os bónus de objetivos da ronda seguinte, ≈157 M€) (cresce ~10 M€ por época no fim, à medida que as estrelas envelhecem e a folha desce). As rivais ficam sempre com 18–22 ciclistas válidos; a diferença de força entre a melhor e a pior rival desce de 9 para ~4–6 (parte porque o comprador automático da UAE leva as melhores rivais); a ordem das rivais na ronda é sorteada por época, porque a ordem fixa por força comprimia o pelotão mais depressa.
- **Feito — objetivos à escolha, menu de gestão e perfil (ronda de feedback):** na pré-época escolhes o nível de cada um dos 2 objetivos do patrocinador (classificação de equipas e resultado em provas): Seguro, Normal ou Ambicioso, com o efeito mostrado (reputação, % de orçamento, bónus em M€ para a reserva). Cumprir um objetivo Ambicioso paga mais (+8 reputação, +12 % orçamento, +3,5 M€) e falhá-lo custa mais (−13, −9,7 %). O Menu (sempre visível no Painel, pré-época e fim de época) abre Plantel, Calendário, Mercado e renovações (só consulta fora da pré-época), Objetivos e finanças, Classificações e Novo jogo (com confirmação). O perfil do percurso deixou de ter a zona cinzenta: só linha de altitude, com o pavé como faixa numerada por baixo. Gravação v6. Calibração (`tests/objetivosNiveis.test.js`, 10 épocas automáticas): a UAE cumpre 16 de 20 objetivos Ambiciosos; uma equipa fraca cumpre 12 de 20 Seguros. Estimativas de jogo.
- **Feito — calendário anual (ronda de feedback):** a época é o ano civil (época 1 = 2026) com as **21 provas de um dia do WorldTour masculino de 2026** e as datas reais (`src/calendar.js`); `game.date` avança de prova em prova e os dias de intervalo são aplicados em bloco (`src/condition.js`: fadiga decai, forma tende para um alvo, moral para 50, lesões em **dias**; cada prova gasta fadiga e mexe em forma e moral). Janelas de mercado: pré-época (inverno) e **1–15 de agosto** (verão: máximo 2 compras/vendas do jogador; as rivais fazem uma ronda curta de 1 compra, sem repetir quem já mudou nesse ano). A janela de verão é uma **simplificação assumida** (as regras da UCI mudaram em 2024; não confirmei o regime de 2026). Cada percurso diz a **fonte** (`oficial` ou `secundária`) e os campos estimados (`estimatedFields`), mostrado no resumo da prova; secundárias: Great Ocean Road, Omloop, Tour of Bruges, E3, Gent-Wevelgem, Dwars e Volta à Flandres. Fontes e lacunas: `docs/superpowers/specs/2026-12-26-percursos-2026-fontes.md`. Prémios por prova escalam com 8/21 e as contagens dos objetivos com 21/8. O `PACE` das 13 novas provas foi calibrado contra tempos **estimados** (distância ÷ velocidade típica), não contra tempos oficiais. Gravação v7. Calendário e Painel mostram datas; o Calendário agrupa por meses.
- **Feito — ronda de melhorias (visto, comentários, simular, negociação, animações):** objetivos de vitórias/pódios/top 5 mostram ✓ verde quando já não podem falhar (a classificação de equipas só se decide no fim); o ecrã da corrida foi compactado para dar +21 % de espaço aos comentários; **Simular** (convocatória) e **Simular o resto** (durante a prova) correm a prova com as ordens por omissão/atuais e ignoram as pausas (mesmo resultado que jogar sem ordens); **negociação simples** ao renovar e comprar: o ciclista pede o salário de mercado, ofereces −10 %, o pedido ou +15 % e ele aceita ou recusa (probabilidade por moral, atração da tua equipa, oferta e situação, mostrada como Provável/Incerto/Improvável; a recusa bloqueia-o até ao fim da janela; o salário acordado conta na folha). Animações (todas respeitam "reduzir movimento"): transição entre ecrãs, resultado em cascata, reserva a subir, título pulsante nas pausas. Pesos e probabilidades são estimativas de jogo. **Adiado da negociação:** contraofertas, vender com negociação, cláusulas, lealdade das rivais.
- **Feito — feedback no telemóvel (escolha da equipa, 2027, regras, lista de partida):** novo jogo começa com **escolha da equipa** (10 equipas por força, com orçamento e estrelas; a reputação inicial é 70 para todas; objetivos e orçamento seguem a posição da equipa escolhida); os objetivos dizem **quantas provas há** (ex.: "Ganhar pelo menos 5 provas (de 21)"); o que escolhes na pré-época (treino e níveis dos objetivos) **mantém-se ao ir ao Mercado e voltar**; o Mercado mostra as **regras** (plantel 16–24, ≥8 roladores/gregários, líder rival intransferível, rivais ≥18, verão máx. 2 movimentos, o que é a reserva) e motivos de bloqueio precisos ao vender; **Equipas e corredores** (Resumo da prova → lista de partida com os 7 de cada equipa, papel e nível). **Calendário de 2027** com as datas oficiais do hub da UCI (`RACE_DATES_2027`); de 2028 em diante usa o dia da semana de 2027 (simplificação minha). A janela de verão abre depois da última prova até 1 de agosto (em 2027 é San Sebastián, 31 de julho). As etapas (Grandes Voltas, etc.) que a UCI também lista não estão modeladas.
- **Feito — reserva inicial e vários saves:** cada equipa começa com uma **reserva inicial** que depende da força (3 M€ a mais forte, +0,5 por posição até 7,5 M€; valores de jogo), mostrada na escolha da equipa. O jogo guarda **várias gravações** (`src/storage.js`, ranhuras; a gravação antiga passa a ser a ranhura `main`): Novo jogo nunca apaga nada, Continuar abre a mais recente, "Jogos gravados" (Início e Menu) abre ou apaga, e "Guardar uma cópia deste jogo" no Menu cria uma ranhura nova (por exemplo antes de começar uma época).
- **Feito — volta por etapas (Paris-Nice):** o calendário tem agora **22 provas**: as 21 clássicas e **Paris-Nice** (8 etapas, 8–15 de março de 2026; 7–14 em 2027), uma entrada com `stages` (`src/stageRaces.js`). Jogas etapa a etapa com os mesmos 7 ciclistas (convocatória fixada na etapa 1; quem se lesiona abandona); a fadiga, a forma e a moral passam de um dia para o seguinte; há **geral por tempo** (desempate pela última etapa e depois pelo id). A etapa 3 é **contrarrelógio por equipas**: cada equipa conta o tempo do **4.º** ciclista (estimativa de jogo) e só há ordens de esforço de equipa. Pontos: geral 25-20-16…; cada etapa 8-5-3 aos 3 primeiros. Prémios: geral `prizeFor×2`, etapa `prizeFor×0,25` (valores de jogo). Para os objetivos, a volta conta como **uma prova** pela geral ("de 22"). Podes **simular a etapa** ou **a volta** no resumo. Gravação v8. Percursos de fontes secundárias (`docs/superpowers/specs/2026-12-26-paris-nice-fontes.md`): usa o percurso **publicado** das etapas 7 e 8 (a prova real foi encurtada por mau tempo); percurso de 2027 ainda não publicado (repete o de 2026). `pace` calibrado para velocidades médias típicas (valores de jogo, não tempos oficiais). **Limite conhecido:** o motor dá diferenças em montanha maiores do que as reais (o 10.º da geral fica a 15–30 min). Fora do âmbito: camisolas, bónus de tempo, sprints intermédios, outras voltas e Grandes Voltas.
- **Feito — painel como base e navegação por separadores:** o painel é o centro do jogo (spec `docs/superpowers/specs/2026-12-26-painel-base-navegacao-design.md`). Barra de 5 separadores (Painel · Plantel · Calendário · Mercado · Finanças; o ecrã Menu desapareceu; "Jogo" tem gravações e novo jogo). O cartão da próxima prova traz a convocatória já sugerida: **Largar** é um toque; "Convocatória" confirma e volta ao painel; "Percurso e rivais" é só consulta; "Simular" corre no próprio painel. Depois da corrida voltas ao painel com o cartão "Último resultado" (o detalhe abre desse cartão). "Atenção" v1 só avisa de lesionados e de convocatória inválida. Pré-época e fim de época mantêm a barra (Painel ativo) para chegares ao plantel, calendário e mercado. Sem alterações ao motor nem às gravações (v8).
- **Por fazer (ordem):** 5) APK com EAS (só quando o jogo estiver fechado). **Adiado do mercado:** negociação com contraofertas, empréstimos, cláusulas de rescisão, finanças detalhadas dos rivais; as rivais não compram ao jogador.
- **Adiado:** o perfil de altitude não desenha as ondulações das colinas; falta decidir se atacar a 30 km da meta é forte de mais.
