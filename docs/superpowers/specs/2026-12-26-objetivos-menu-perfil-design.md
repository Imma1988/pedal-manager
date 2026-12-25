# Objetivos à escolha, menu de gestão e perfil do percurso — desenho

## Porquê
Feedback depois de jogar o passo 4:
1. Seria bom escolher entre vários tipos de objetivos, com prémios diferentes.
2. O esquema do percurso parece estranho (zona cinzenta).
3. O botão "Menu" leva sempre ao ecrã de novo jogo; falta um menu com plantel, calendário, contratações, renovações, objetivos, etc.

## Decisões do utilizador
- Menu sempre visível; **Mercado e renovações só abrem na pré-época** (fora dela mostram o estado e dizem "abre na pré-época"). Sem segunda janela a meio da época.
- O resto (valores, formato) são decisões minhas, marcadas abaixo.

## 1. Objetivos à escolha (decisão minha nos valores)
- Na pré-época o jogador escolhe, para cada um dos **2 objetivos**, um de 3 níveis: **Seguro**, **Normal** (o de hoje, por força da equipa `k`) e **Ambicioso**. Por omissão vem o Normal.
- Objetivo 1 (classificação de equipas, `top n`, com `n = min(10, k + 1)` no Normal): Seguro `n + 2` (máx. 10), Ambicioso `n − 1` (mín. 1).
- Objetivo 2 (resultados): para `k ≤ 2` vitórias 1 / 2 / 3; para `k ≤ 5` vitórias 1 / 1 (normal) / 2 (seguro: pódio de um ciclista; ambicioso: 2 vitórias); para `k > 5` seguro = um ciclista no top 5 de uma prova (novo contador `top5`), normal = um pódio, ambicioso = uma vitória. O construtor fixa os valores exatos de modo a que Seguro < Normal < Ambicioso em dificuldade, e confirma com a medição.
- **Efeitos por objetivo** (somados), hoje equivalentes a: cumprido `+5` reputação e `+7,5 %` orçamento; falhado `−10` reputação e `−7,5 %`. Cada nível multiplica:

  | Nível | Se cumprires | Se falhares |
  |---|---|---|
  | Seguro | reputação ×0,6, orçamento ×0,6, bónus 0,5 M€ | perdas ×0,6 |
  | Normal | ×1, bónus 1,5 M€ | ×1 |
  | Ambicioso | ganhos ×1,6, bónus 3,5 M€ | perdas ×1,3 |

  O bónus em M€ vai para a reserva no fim da época. Teto e piso do orçamento (30 e 5,76 M€) mantêm-se; despedimento continua com reputação ≤ 30. Com todos os objetivos Normais os resultados são **iguais aos de hoje**.
- A pré-época mostra, por opção, "se cumprires: +X reputação, +Y % orçamento, +Z M€; se falhares: −…". O Painel e o fim de época mostram o nível escolhido e o que rendeu.
- `startSeason(game, level, objectiveLevels = { top: 'normal', result: 'normal' })`: a escolha fica em `finance.objectives` (com `level`); gravação **v6**.

## 2. Perfil do percurso
- Tirar as colunas castanhas de altura total sobre os sectores e o preenchimento cinzento sob a linha. O perfil passa a ser a linha (laranja nas subidas, azul nas descidas) e os sectores de pavé/terra só uma faixa fina por baixo, **numerados**; a parte já corrida continua com um realce suave. Muda `src/ui/Profile.js` (usado no Painel, Resumo e Corrida). Sem dados novos: as ondulações das colinas continuam a não existir (já adiado).

## 3. Menu de gestão
- O botão "Menu" (Painel, Pré-época, Fim de época) passa a abrir o **Menu**, não o ecrã inicial. O ecrã inicial (Continuar / Novo jogo) só aparece ao abrir a app.
- Entradas: **Plantel**, **Calendário** (as 8 provas, com estado, o teu melhor resultado e o vencedor), **Mercado e renovações**, **Objetivos e finanças** (orçamento, reserva, salários, treino, objetivos com progresso e prémios, balanço da época anterior), **Classificações** (as 10 equipas e os 20 melhores ciclistas), **Novo jogo** (com confirmação) e **Voltar**.
- Mercado e renovações: o mesmo `MarketScreen` em modo só de leitura fora da pré-época (sem botões de compra/venda/renovar, com o aviso "Abre na pré-época"). O Android "voltar" desde um sub-ecrã volta ao Menu; do Menu volta ao ecrã de onde se abriu.

## Fora de âmbito
Segunda janela de mercado, novos tipos de objetivos para além dos 3 níveis, relevo real das colinas, filtros nas listas.

## Critérios de qualidade
- Todos os objetivos Normais dão exatamente os mesmos efeitos de reputação e orçamento do passo 3 (testes antigos de reputação/orçamento passam).
- Seguro cumprido > Normal em segurança e Ambicioso rende mais mas falhar custa mais; em 10 épocas automáticas com escolha `ambicioso` a UAE cumpre pelo menos metade, e uma equipa fraca com `seguro` cumpre mais de metade (calibrar com a medição).
- A reserva continua nunca negativa; `basico` continua sempre possível.
- Sem scroll horizontal a 375 px; todas as entradas do menu abrem e voltam.
- Gravações v5 deixam de carregar (aviso existente).

## Abordagens consideradas
1. **Níveis Seguro/Normal/Ambicioso por objetivo (escolhida):** poucas decisões, fácil de equilibrar, reutiliza o passo 3.
2. Lista grande de objetivos (vencer uma prova concreta, formar um jovem, equilibrar contas) com prémios próprios: mais variedade, mas cada tipo precisa de regra, medição e ecrã; fica para depois.
3. Escolher livremente a dificuldade como número: difícil de explicar e de equilibrar.
