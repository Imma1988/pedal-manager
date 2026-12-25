# Objetivos à escolha, menu de gestão e perfil do percurso — plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: usar superpowers:executing-plans (ou subagent-driven-development) para implementar este plano tarefa a tarefa. Os passos usam caixas `- [ ]`.

**Objetivo:** escolher o nível (Seguro / Normal / Ambicioso) de cada objetivo do patrocinador com prémios diferentes, ter um menu de gestão com plantel, calendário, mercado, objetivos e classificações, e um perfil de percurso sem a zona cinzenta.

**Arquitetura:** `src/finance.js` ganha níveis de objetivo e os efeitos por objetivo (`objectiveEffects`), que substituem o uso direto de `nextReputation`/`nextBudget` em `src/game.js` (as funções antigas ficam e a equivalência com o nível Normal é testada). `startSeason` recebe os níveis escolhidos. A UI ganha `MenuScreen`, `CalendarScreen`, `StandingsScreen`, `FinanceScreen`, escolha de objetivos na `PreseasonScreen` e um `MarketScreen` só de leitura fora da pré-época; `Profile.js` muda o desenho. O motor não muda.

**Tecnologias:** JavaScript puro em `src/` (sem React, testável em Node/Jest), React Native + Expo na UI, `jest-expo`.

**Spec:** `docs/superpowers/specs/2026-12-26-objetivos-menu-perfil-design.md`

## Restrições globais

- Textos em português de Portugal; identificadores em inglês. Valores são estimativas minhas e a UI diz "valores de jogo".
- `GAME_VERSION = 6`; gravações v5 deixam de carregar (aviso existente).
- Efeitos base por objetivo (soma dos dois): cumprido `+5` reputação e `+7,5 %` orçamento; falhado `−10` reputação e `−7,5 %`. Multiplicadores por nível: Seguro ganhos ×0,6 / perdas ×0,6 / bónus 0,5 M€; Normal ×1 / ×1 / 1,5 M€; Ambicioso ganhos ×1,6 / perdas ×1,3 / 3,5 M€. Orçamento seguinte = `clamp(orçamento × (1 + soma das variações), 5,76, 30)`; reputação `clamp(rep + soma, 0, 100)`; arredondar a 2 casas (orçamento) e ao inteiro (reputação). Bónus em M€ soma-se à reserva no `newSeason`. Despedimento com reputação ≤ 30.
- Com os dois objetivos em Normal, reputação e orçamento seguintes são **iguais** a `nextReputation`/`nextBudget` de hoje (2 cumpridos +10/×1,15; 1 → −5/×1; 0 → −20/×0,85).
- Objetivo 1 `top`: Normal `n = min(10, k + 1)`; Seguro `min(10, n + 2)`; Ambicioso `max(1, n − 1)`. Objetivo 2 (resultado): `k ≤ 2` vitórias 1 / 2 / 3; `3 ≤ k ≤ 5` seguro = pódio (1 ciclista no top 3), normal = 1 vitória, ambicioso = 2 vitórias; `k > 5` seguro = 1 ciclista no top 5 de uma prova (novo contador `finance.top5`), normal = 1 pódio, ambicioso = 1 vitória. Ids de objetivo: `top`, `wins`, `podium`, `top5`.
- Sem alterar `src/engine.js`, `src/ai.js`, `src/lineup.js`, `src/market.js`, `src/marketAI.js`. Commits só com autorização; ramo `menu-e-objetivos` cortado de `main`. Trailer `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`; identidade `git -c user.name="Emanuel Teixeira" -c user.email="imateixeira23054@gmail.com"`. **Os passos "Commit" só se executam depois de autorização.**
- Node: `export PATH="$HOME/.local/bin:$HOME/.local/share/node/bin:$PATH"`; `cd` para `app-ciclismo`; Jest completo no fundo (≈ 3 min).

## Foco de revisão

1. Níveis inválidos ou ausentes em `startSeason` caem em `normal`; escolher níveis fora da pré-época ou repetir `startSeason` é ignorado.
2. Jogo despedido (`acceptOffer`) recebe objetivos Normais por omissão e pode escolher na pré-época da equipa nova.
3. Equipa em `k = 1` e `k = 10`: os 3 níveis existem, são distintos e avaliáveis (nada de `n < 1` nem `> 10`).
4. Menu aberto em cada ecrã (Painel, pré-época, fim de época): "voltar" regressa ao ecrã de origem; sub-ecrãs nunca largam a corrida em curso.
5. Mercado só de leitura fora da pré-época: nenhum botão de compra/venda/renovação ativo; os dados continuam corretos.

---

### Tarefa 1: Níveis de objetivo e efeitos (puro)

**Ficheiros:**
- Modificar: `src/finance.js`, `tests/finance.test.js`

**Interfaces:**
- Consome: o que já existe em `src/finance.js` (`makeObjectives(k)`, `evaluateObjectives`, `nextBudget`, `nextReputation`).
- Produz:
  - `OBJECTIVE_LEVELS = ['seguro', 'normal', 'ambicioso']` e `LEVEL_EFFECT = { seguro: { gain: 0.6, loss: 0.6, bonus: 0.5 }, normal: { gain: 1, loss: 1, bonus: 1.5 }, ambicioso: { gain: 1.6, loss: 1.3, bonus: 3.5 } }`.
  - `makeObjectives(k, levels = { top: 'normal', result: 'normal' })` → 2 objetivos `{ id, n, text, level, slot: 'top'|'result' }`; níveis inválidos → `normal`.
  - `objectiveOptions(k)` → `{ top: [3 objetivos], result: [3 objetivos] }` (ordem seguro, normal, ambicioso) com `effect: { metRep, metBudget, metBonus, failRep, failBudget }` já calculado.
  - `evaluateObjectives(objectives, { teamRank, wins, podiums, top5 })` → `{ met, count }` (suporta o id `top5`).
  - `objectiveEffects(objectives, met) → { reputation: number, budgetFactor: number, bonus: number }` (soma por objetivo conforme `met[i]` e o nível).

- [ ] **Passo 1: Escrever os testes (vermelho)** em `tests/finance.test.js`:
  - `makeObjectives sem níveis é igual ao de hoje` (para k=1,4,8, mesmos `id`, `n`, `text`).
  - `níveis: top segue n+2 / n / n−1 e respeita [1,10]` (k=1 ambicioso → `n = 1`; k=9 seguro → `n = 10`).
  - `resultado: k=1 vitórias 1/2/3; k=4 pódio/1 vitória/2 vitórias; k=8 top5/pódio/vitória` (ids `wins`, `podium`, `top5`).
  - `nível inválido cai em normal`.
  - `objectiveOptions devolve 3+3 opções distintas com efeito calculado` (Ambicioso `metRep` 8, `failRep` −13, `metBonus` 3,5; Seguro 3 / −6 / 0,5).
  - `evaluateObjectives avalia top5`.
  - `objectiveEffects com tudo Normal equivale a nextReputation/nextBudget` (0, 1 e 2 cumpridos: reputação +10/−5/−20 e fator 1,15/1/0,85).
  - `ambicioso cumprido + normal falhado` e `seguro falhado` dão os valores da tabela das restrições globais.
- [ ] **Passo 2: Correr** `npx jest tests/finance.test.js` — Esperado: FAIL nos testes novos.
- [ ] **Passo 3: Implementar** em `src/finance.js` as assinaturas acima; a soma das variações de orçamento usa `±0,075 × multiplicador` por objetivo.
- [ ] **Passo 4: Correr** o ficheiro — Esperado: PASS.
- [ ] **Passo 5: Commit** (só com autorização): `git commit -m "níveis de objetivo e efeitos"`.

---

### Tarefa 2: Escolha de objetivos no jogo (v6)

**Ficheiros:**
- Modificar: `src/game.js`, `tests/game.test.js`, `tests/helpers/simEpocas.js`, `tests/financas.test.js` (se algum valor mudar)
- Criar: `tests/objetivos.test.js`

**Interfaces:**
- Consome: Tarefa 1.
- Produz: `GAME_VERSION = 6`; `startSeason(game, level, objectiveLevels = { top: 'normal', result: 'normal' })` — reescreve `finance.objectives` com `makeObjectives(rank, objectiveLevels)` (rank atual) antes de iniciar a época; `finishRace` conta `finance.top5` (jogador com ciclista ≤ 5 → +1 por prova; reposto a 0 em `startSeason`/`newSeason`/`startGame`); `previewSeasonEnd(game)` ganha `effects` (`objectiveEffects`) e `objectives` com `level` e `met`; `reputationAfter`, `budgetAfter` e `dismissed` passam a vir de `effects`; `newSeason` soma `effects.bonus` à `finance.reserve` e guarda `lastSeason.bonus`; `acceptOffer` põe objetivos Normais.

- [ ] **Passo 1: Escrever `tests/objetivos.test.js` e ajustar os existentes (vermelho):**
  - `startSeason sem níveis dá objetivos normais e o fim de época coincide com o passo 3` (reputação e orçamento seguintes iguais a `nextReputation`/`nextBudget`).
  - `startSeason com ambicioso grava level nos objetivos` e `níveis inválidos caem em normal`.
  - `startSeason repetido ou fora da pré-época ignora novos níveis`.
  - `previewSeasonEnd: ambicioso falhado desce mais que normal falhado` (partindo do mesmo estado com `wins = 0`).
  - `newSeason soma o bónus à reserva` (ambicioso cumprido: +3,5 M€ por objetivo; `lastSeason.bonus` coerente).
  - `finishRace conta top5`.
  - `acceptOffer repõe objetivos normais`.
  - Atualizar `version` para 6 nos testes que a verificam; `simEpocas.js` continua a chamar `startSeason(g, nível)` sem níveis.
- [ ] **Passo 2: Correr** `npx jest tests/objetivos.test.js tests/game.test.js` — Esperado: FAIL.
- [ ] **Passo 3: Implementar** as alterações descritas em Interfaces em `src/game.js`.
- [ ] **Passo 4: Correr** esses ficheiros e a suite completa no fundo (`npx jest > <scratchpad>/fullN.log 2>&1`) — Esperado: PASS (sem regressões em `financas`, `mercado`, `balanceReal`, `evolucao`).
- [ ] **Passo 5: Commit** (só com autorização): `git commit -m "escolha de objetivos no jogo (v6)"`.

---

### Tarefa 3: Perfil do percurso

**Ficheiros:**
- Modificar: `src/ui/Profile.js`

**Interfaces:**
- Consome/produz: mesmo componente e props (`course`, `km`, `groups`, `myGroupIndex`); sem alterar `elevationPoints` nem o `viewmodel`.

- [ ] **Passo 1: Implementar o desenho novo** (sem teste automático: é visual): remover o `Path` de preenchimento `C.surface` sob a linha e as colunas `pbX` de altura total; manter o realce suave `accent` a 0,14 da parte já corrida (agora apenas sobre a linha/faixa, via área recortada); manter a linha laranja/azul e os triângulos de momentos-chave; pavé/terra como faixa fina (altura 5) por baixo do eixo, com o número do sector (1, 2, …) por cima de cada faixa se couber (largura ≥ 14 px), senão sem número; legenda "pavé / terra batida" mantém-se. Texto de acessibilidade igual.
- [ ] **Passo 2: Verificar no browser a 375 px** o Resumo da Strade Bianche e o Painel: sem coluna castanha nem fundo cinzento, sectores visíveis e numerados, perfil legível; ver também a Corrida (parte corrida realçada). Repor o viewport a `desktop`.
- [ ] **Passo 3: Commit** (só com autorização): `git commit -m "perfil do percurso mais limpo"`.

---

### Tarefa 4: Menu de gestão e escolha na pré-época

**Ficheiros:**
- Criar: `src/ui/MenuScreen.js`, `src/ui/CalendarScreen.js`, `src/ui/StandingsScreen.js`, `src/ui/FinanceScreen.js`
- Modificar: `src/ui/viewmodel.js`, `src/ui/PreseasonScreen.js`, `src/ui/MarketScreen.js`, `src/ui/DashboardScreen.js`, `src/ui/SeasonEndScreen.js`, `App.js`
- Testar: `tests/viewmodel.test.js` (descrição "menu e objetivos nos ecrãs")

**Interfaces:**
- Consome: Tarefas 1–2.
- Produz (em `src/ui/viewmodel.js`):
  - `calendarModel(game) → [{ index, name, km, done, winner: string|null, myBest: number|null, next: boolean }]`.
  - `standingsModel(game) → { teams: [{ rank, name, points, mine }] (10), riders: [{ rank, name, teamName, points, mine }] (20) }`.
  - `financeModel(game) → { budget, reserve, payroll, available, level (treino), objectives: [{ text, level, progress, reward }], lastSeason, seasonPrize, preseason }`.
  - `preseasonModel(game)` ganha `objectiveOptions: { top: [...], result: [...] }` (de `objectiveOptions(rank)` com texto de efeito pronto: "Se cumprires: +X reputação, +Y % orçamento, +Z M€ · Se falhares: −A reputação, −B % orçamento") e `selectedObjectives: { top, result }` (níveis atuais).
  - `marketModel(game)` ganha `open: boolean` (`game.finance.preseason && !game.finance.dismissed`).
  - Ecrãs: `MenuScreen({ onPlantel, onCalendar, onMarket, onFinance, onStandings, onNewGame, onBack, marketOpen })`; `PreseasonScreen` recebe e devolve os níveis em `onStart(level, objectiveLevels)`; `MarketScreen` com `model.open === false` mostra `Notice` "O mercado abre na pré-época" e esconde botões de ação (renovar, comprar, vender).
  - `App.js`: ecrãs novos `menu`, `calendar`, `standings`, `finance`; o botão "Menu" do Painel, da pré-época e do fim de época abre `menu` (guarda o ecrã de origem para "Voltar"); o Android "voltar" de sub-ecrãs volta a `menu` e de `menu` à origem; o botão "Menu" que ia para `home` deixa de existir (o `home` só aparece ao abrir a app).

- [ ] **Passo 1: Escrever os testes do viewmodel (vermelho):** `calendarModel` tem 8 entradas, a primeira por correr marcada `next`, `winner`/`myBest` preenchidos depois de uma prova (usar `g2` do ficheiro); `standingsModel` tem 10 equipas e 20 ciclistas ordenados, a tua equipa `mine`; `financeModel` coerente com `availableBudget`/`payroll`/`lastSeason`; `preseasonModel.objectiveOptions` tem 3+3 opções com texto de efeito que contém os números do `effect`; `selectedObjectives` por omissão `normal`; `marketModel(game).open` verdadeiro na pré-época e falso depois de `startSeason`.
- [ ] **Passo 2: Correr** `npx jest tests/viewmodel.test.js` — Esperado: FAIL.
- [ ] **Passo 3: Implementar viewmodel e ecrãs.** Mesmo estilo dos ecrãs existentes (`Screen`, `Section`, `Row`, `Pressy`, tema); a escolha de objetivos na pré-época como dois grupos de opções (rádio) com título do objetivo, texto de cada nível e linha de efeito; entradas do menu como botões grandes (`Button`), "Novo jogo" no fim com confirmação (`confirmar`) e "Voltar". Sem scroll horizontal a 375 px.
- [ ] **Passo 4: Correr** o viewmodel e a suite completa no fundo + `npx expo export --platform android --output-dir <scratchpad>/expN` — Esperado: PASS e export sem erros.
- [ ] **Passo 5: Commit** (só com autorização): `git commit -m "menu de gestão e escolha de objetivos"`.

---

### Tarefa 5: Medição, documentação e verificação final

**Ficheiros:**
- Criar: `tests/objetivosNiveis.test.js`
- Modificar (se a medição o exigir): constantes em `src/finance.js`; `docs/2026-12-23-gestao-ciclismo-design.md` ("Estado atual")

- [ ] **Passo 1: Escrever `tests/objetivosNiveis.test.js`:** 10 épocas automáticas (como `tests/financas.test.js`, com `renewAll`) para a UAE com `ambicioso` nos dois objetivos e para uma equipa fraca (como em `tests/financas.test.js`) com `seguro`; verificar: reserva ≥ 0, reputação em [0, 100], a UAE cumpre ≥ metade dos objetivos ambiciosos, a equipa fraca cumpre > metade dos seguros; registar nos comentários os números reais (objetivos cumpridos, reputação e orçamento por época).
- [ ] **Passo 2: Correr** (fundo) e registar os números. Se falhar, ajustar os alvos por nível (a regra de `n` ou de vitórias) e **não** o motor; cada ajuste fica como ruling.
- [ ] **Passo 3: Atualizar a documentação** ("Estado atual": escolha de objetivos, menu, perfil; valores medidos).
- [ ] **Passo 4: Suite inteira no fundo + `npx expo export --platform android`** — Esperado: tudo PASS, sem erros.
- [ ] **Passo 5: Verificação no browser a 375 px** (`window.confirm = () => true`): Novo jogo → pré-época com escolha de objetivos (ver os efeitos de cada nível, escolher Ambicioso num e Seguro noutro) → Começar → Painel mostra os níveis → Menu → cada entrada abre e volta (Plantel, Calendário, Mercado só de leitura com aviso, Objetivos e finanças, Classificações) → Novo jogo com confirmação; sem scroll horizontal. Repor o viewport a `desktop`.
- [ ] **Passo 6: Commit** (só com autorização): `git commit -m "calibração dos objetivos e documentação"`.

---

## Auto-revisão

- Cobertura da spec: níveis e efeitos (T1), escolha e efeitos no jogo, bónus e v6 (T2), perfil (T3), menu com calendário, mercado só de leitura, objetivos/finanças e classificações (T4), calibração e verificação (T5). Sem lacunas.
- Nomes consistentes entre tarefas: `OBJECTIVE_LEVELS`, `LEVEL_EFFECT`, `makeObjectives(k, levels)`, `objectiveOptions`, `objectiveEffects`, `startSeason(game, level, objectiveLevels)`, `calendarModel`, `standingsModel`, `financeModel`, `marketModel.open`, `objectiveOptions`/`selectedObjectives` no `preseasonModel`.
- Proporção: plano mais curto que a spec expandida; corpos de funções por escrever, só assinaturas, valores e testes.
