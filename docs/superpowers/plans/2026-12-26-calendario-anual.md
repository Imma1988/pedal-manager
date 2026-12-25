# Calendário anual Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Substituir as 8 provas seguidas por um calendário anual com as 21 provas de um dia do WorldTour 2026, datas reais, condição (fadiga, forma, moral, lesões) que varia com os dias de intervalo, contratos em anos civis e duas janelas de mercado (inverno e agosto).

**Architecture:** O jogo continua a avançar de prova em prova. Cada entrada do calendário tem `date`; `finishRace` aplica os dias desde a prova anterior (recuperação, forma, moral, lesões em dias) antes de somar o desgaste da corrida. A lógica nova vive em módulos puros (`src/calendar.js`, `src/condition.js`), sem React. Percursos novos e revistos usam o `make`/`fromFeatures` existente em `src/courses2026.js`, com os dados de `docs/superpowers/specs/2026-12-26-percursos-2026-fontes.md` e etiquetas de origem.

**Tech Stack:** JavaScript puro nos módulos de jogo, Jest (`tests/**/*.test.js`), React Native + Expo para os ecrãs.

**Spec:** `docs/superpowers/specs/2026-12-26-calendario-anual-design.md`; dados dos percursos: `docs/superpowers/specs/2026-12-26-percursos-2026-fontes.md`.

**Branch:** criar `calendario-anual` a partir de `menu-e-objetivos` (o ramo `menu-e-objetivos` ainda não foi fundido em `main` e esta ronda depende dele). Commits só com autorização do utilizador (mensagens sugeridas em cada tarefa).

## Global Constraints
- Respostas e textos de jogo em português de Portugal; identificadores de código em inglês, texto de domínio em português.
- Ambiente: `export PATH="$HOME/.local/bin:$HOME/.local/share/node/bin:$PATH"` (Node não está no PATH); `cd /Users/emanuelteixeira/Dev/gestao-ciclismo/app-ciclismo` antes de qualquer comando; macOS sem `timeout`; `sed -i ''`.
- A suite completa demora ~3 min: correr em segundo plano para um ficheiro de log no scratchpad e ler o fim.
- Os módulos de `src/` não importam React. Motor e `ai.js`/`lineup.js` não mudam, exceto onde a tarefa o diz.
- Todas as taxas, durações e preços novos são estimativas de jogo: marcar com comentário `// estimativa de jogo` e listá-las na documentação.
- Nunca inventar dados de percurso: onde nenhuma fonte tem o valor, usar valor genérico com `estimated: true` por campo (ver Task 4) e listar no documento de fontes.
- Preferir dado oficial ao secundário quando discordam. Datas: 21 provas conforme a tabela da spec (GP Québec 11 set, Montréal 13 set).
- Save: `GAME_VERSION = 7`; gravações antigas não carregam (o menu avisa, como já acontece).
- Não parar o servidor Expo do utilizador na porta 8081; browser a 375×812 e repor `desktop` no fim.

## Review Focus
- **Semana de provas coladas (E3, Gent-Wevelgem, Dwars, Flandres, 25 mar–5 abr):** o jogador tem de conseguir convocar 7 + líder; se faltarem ciclistas disponíveis o jogo avisa em vez de bloquear. Teste em Task 2.
- **Despedimento + pré-época do novo ano:** as propostas de outras equipas e o ano civil continuam coerentes depois de `newSeason`. Teste em Task 1.
- **Janela de verão:** o plantel do jogador nunca fica abaixo de 16, acima de 24, nem sem 8 roladores/gregários; o limite de 2 movimentos aplica-se a compras e vendas. Teste em Task 5.
- **Rivais a transferir o mesmo ciclista no inverno e no verão do mesmo ano:** não pode acontecer (`moved` por ano). Teste em Task 5.
- **Tempo da suite:** com 21 provas, os testes de 10 épocas triplicam; o plano reduz o nº de épocas simuladas nos testes onde a conclusão se mantém (ver Task 6) e regista o tempo total.

## File Structure
- Create `src/calendar.js` — datas, dias entre provas, janelas de mercado, ano civil.
- Create `src/condition.js` — evolução por dias (fadiga, forma, moral, lesões) e efeito de uma corrida.
- Modify `src/courses2026.js` — 21 percursos com `date`, `fonte`, `estimated`.
- Modify `src/course.js` (só `buildCourse`) — guardar `date`, `fonte`, `estimatedFields`.
- Modify `src/game.js` — calendário com datas, `game.date`, `finishRace` com dias, `newSeason`, janela de verão, versão 7.
- Modify `src/market.js`, `src/marketAI.js` — janela de verão (2 movimentos; ronda curta das rivais).
- Modify `src/progression.js` — lesões em dias.
- Modify `src/finance.js` — prémios e objetivos a escalar com 21 provas.
- Modify `src/ui/viewmodel.js`, `CalendarScreen.js`, `DashboardScreen.js`, `BriefingScreen.js`, `MarketScreen.js`, `App.js` — datas, meses, janelas, nota de origem dos dados.
- Tests: `tests/calendar.test.js`, `tests/condition.test.js`, `tests/courses2026.test.js` (estender), `tests/balance2026.test.js` (estender), `tests/janelaVerao.test.js`, mais ajustes aos testes existentes listados em cada tarefa.

---

### Task 1: Datas, `game.date` e ano civil

**Files:**
- Create: `src/calendar.js`, `tests/calendar.test.js`
- Modify: `src/game.js`, `src/courses2026.js` (só o campo `date` nas 8 provas atuais; as novas entram na Task 4), `tests/game.test.js`, `tests/mercadoJogo.test.js` (versão 7)

**Interfaces:**
- Produces (`src/calendar.js`):
  - `RACE_DATES: { [courseId]: 'YYYY-MM-DD' }` (as 21 datas da spec; as provas ainda sem percurso ficam em falta até Task 4, por isso o mapa é completo desde já e `COURSES2026` é que decide quem corre).
  - `dayOf(isoDate): number` (dia do ano, 1–366, UTC); `daysBetween(a, b): number` (b − a em dias, inteiro ≥ 0 quando b ≥ a).
  - `yearOf(season: number): number` (= 2025 + season: época 1 = 2026).
  - `WINDOWS = { winter: 'inverno', summer: { from: '08-01', to: '08-15' } }` e `windowAt(isoDate): 'summer' | null`.
- Produces (`src/game.js`): `game.date` (ISO, começa em `YYYY-01-01` da época), `game.calendar[i] = { courseId, date, done, result }`, `GAME_VERSION = 7`.

- [ ] **Step 1: Testes (RED).** Em `tests/calendar.test.js`: `daysBetween('2026-03-21','2026-03-25') === 4`; `yearOf(1) === 2026` e `yearOf(3) === 2028`; `windowAt('2026-08-10') === 'summer'`, `windowAt('2026-08-16') === null`; `RACE_DATES['il-lombardia'] === '2026-10-10'`; as 21 datas estão por ordem cronológica e todas dentro de 2026. Em `tests/game.test.js`: `startGame(1).date === '2026-01-01'`, cada entrada de `calendar` tem `date` igual a `RACE_DATES[courseId]`, versão 7. Teste de revisão (despedimento): depois de `newSeason`, `game.date` é `2027-01-01` e as `offers` continuam definidas quando `dismissed`.
- [ ] **Step 2: Correr e ver falhar** — `npx jest tests/calendar.test.js tests/game.test.js` (módulo/campos em falta).
- [ ] **Step 3: Implementar** `src/calendar.js`; em `startGame` o calendário passa a `COURSES2026.map((c) => ({ courseId: c.id, date: RACE_DATES[c.id], done: false, result: null }))` e `date: '2026-01-01'`; em `newSeason` o calendário é refeito com as datas do ano seguinte (mesmo dia/mês, ano `yearOf(season)`), `game.date = <ano>-01-01`. Atualizar os asserts de versão (6 → 7) em `tests/game.test.js` e `tests/mercadoJogo.test.js`.
- [ ] **Step 4: Correr** os mesmos testes e `npx jest tests/viewmodel.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** (com autorização): `Calendário: datas das provas, game.date e ano civil`.

---

### Task 2: Condição por dias (fadiga, forma, moral, lesões)

**Files:**
- Create: `src/condition.js`, `tests/condition.test.js`
- Modify: `src/game.js` (`finishRace`, `FATIGUE`), `src/progression.js` (lesões em dias), `tests/evolucao.test.js`, `tests/condicao.test.js`, `tests/game.test.js` (asserts de lesões e fadiga por prova)

**Interfaces:**
- Consumes: `daysBetween` (Task 1), `TRAINING_LEVELS[level].carry` e `.rate` (`src/finance.js`), `FATIGUE`, `injuriesFromLog`.
- Produces (`src/condition.js`, puro):
  - `restDays(rider, days, ctx): rider` — devolve uma cópia com `fadiga` a decair (`fadiga × carryDay^days`, `carryDay = carryPorProva^(1/14)` para um intervalo de referência de 14 dias; `ctx.carry` é o carry do nível de treino do jogador ou `FATIGUE.carry`), `forma` a aproximar-se do alvo `clamp(70 + 0.25·(60 − fadiga) + ctx.formaBonus, 30, 100)` com taxa `1 − 0.93^dias`, `moral` a regressar a 50 com taxa `1 − 0.97^dias`, `lesao` (agora em **dias**) a descer `dias`, nunca abaixo de 0.
  - `afterRace(rider, { spent, position, raced }): rider` — soma `FATIGUE.perSpent × spent` à fadiga (máx. `FATIGUE.max`); para quem correu, forma sobe até +4 se acabou no top 10 (e desce até −3 se acabou fora com fadiga ≥ 50); moral: vitória +8, top 3 +5, top 10 +3, resto −1; quem não correu −0,5. Tudo limitado a [0,100] (forma [30,100]).
  - `INJURY_DAYS_PER_RACE = 10` — `lesao` guarda dias; `injuriesFromLog(...).races` (1–3) converte-se em `races × 10` dias. Estimativa de jogo.
- Changes: `isAvailable(rider)` continua a ser `lesao <= 0` (dias restantes na data da prova).
- `finishRace(game, index, raceState)`: primeiro `days = daysBetween(game.date, calendar[index].date)` aplica `restDays` a todos os ciclistas, depois `afterRace`, regista resultado e lesões novas (em dias), define `game.date = calendar[index].date`. Treino por prova mantém-se como está.

- [ ] **Step 1: Testes (RED)** em `tests/condition.test.js`: (a) `restDays` com 0 dias não altera nada; (b) 14 dias de descanso com carry 0,5 deixa a fadiga em ≈ metade (±1); (c) forma sobe para o alvo quando a fadiga é 0 e desce quando é 80, sempre em [30,100]; (d) moral 80 baixa e moral 20 sobe em direção a 50; (e) `afterRace` vitória dá moral +8 e quem não correu −0,5; (f) `lesao` 12 dias descontados em 5 dias fica 7, em 20 dias fica 0. Teste de revisão (semana colada): numa época simulada automaticamente (semente fixa), em cada uma das provas de 25 de março a 5 de abril o jogador tem pelo menos 8 ciclistas disponíveis para `suggestLineup` (7 + líder); se não houver, `playerSuggestion` devolve aviso em vez de lançar erro. Em `tests/game.test.js`: depois de `finishRace(g, 0, ...)` `g.date` é a data da prova 0.
- [ ] **Step 2: Correr e ver falhar** — `npx jest tests/condition.test.js`.
- [ ] **Step 3: Implementar** `src/condition.js`; usar em `finishRace`; converter `lesao` para dias (em `progression.js` onde se cria/lê e em `newSeason`: zerar como já faz); remover o antigo `r.lesao -= 1` por prova. Ajustar os testes existentes que assumiam lesões por prova ou fadiga por prova (`evolucao`, `condicao`, `game`, `progression`).
- [ ] **Step 4: Correr** `npx jest tests/condition.test.js tests/game.test.js tests/evolucao.test.js tests/condicao.test.js tests/progression.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** (com autorização): `Condição por dias: fadiga, forma, moral e lesões`.

---

### Task 3: Rever os 8 percursos atuais com os dados oficiais

**Files:**
- Modify: `src/courses2026.js`, `src/course.js` (campos `fonte` e `estimatedFields` em `buildCourse`), `tests/courses2026.test.js`, `tests/percursos2026.test.js`

**Interfaces:**
- Consumes: documento de fontes (secções "Dados oficiais completos", "Dados oficiais lidos nos PDFs" e "Dados parciais ou secundários").
- Produces: `make({ ..., fonte: 'oficial' | 'secundária', estimatedFields: string[] })`; cada curso exportado tem `course.fonte` e `course.estimatedFields` (lista de nomes de elementos cujo comprimento/declive é genérico). Cada percurso lista `source` com os URLs usados.

- [ ] **Step 1: Testes (RED)** em `tests/courses2026.test.js`: para cada percurso, `officialKm` igual ao do documento (Strade Bianche 203, Milano-Sanremo 298, Flandres 270 [secundário 271 documentado], Roubaix 258,3→258, Amstel 257,2→257, Flèche 200, Liège 259,5→260 [arredondar como o motor], Lombardia 239); `course.fonte` definido; Roubaix com 30 setores de pavé cuja soma ≈ 54,7 km (±1 km, o motor arredonda a km inteiros); Amstel com 33 subidas; Liège com 11 subidas; Flèche termina na subida do Mur de Huy; Strade Bianche com 14 setores e 63,1 km de terra (±2 km); nenhum percurso sem `fonte`.
- [ ] **Step 2: Correr e ver falhar** — `npx jest tests/courses2026.test.js tests/percursos2026.test.js`.
- [ ] **Step 3: Implementar** reescrevendo `features` de cada um dos 8 percursos a partir do documento (km de início = km do documento, comprimento e declive oficiais); adicionar `fonte` e `estimatedFields` em `make`. `PACE` recalibra-se no fim da Task 4 com `tests/balance2026.test.js` (não antes).
- [ ] **Step 4: Correr** `npx jest tests/courses2026.test.js tests/percursos2026.test.js tests/course.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** (com autorização): `Percursos atuais revistos com dados oficiais`.

---

### Task 4: 13 percursos novos e calendário de 21 provas

**Files:**
- Modify: `src/courses2026.js`, `src/calendar.js` (se faltar alguma data), `src/game.js` (calendário já vem de `COURSES2026`), `tests/courses2026.test.js`, `tests/balance2026.test.js`, `tests/balanceReal.test.js`, `tests/game.test.js` e restantes testes que assumem 8 provas (`calendar.length === 8`, `seasonEnd`, `viewmodel`, `financas`, `mercado`)

**Interfaces:**
- Consumes: `make`, `fromFeatures` e `PACE` (Task 3), `RACE_DATES` (Task 1).
- Produces: `COURSES2026` com 21 percursos pela ordem cronológica da spec, `id`s: `cadel-evans-great-ocean-road`, `omloop-het-nieuwsblad`, `strade-bianche`, `milano-sanremo`, `tour-of-bruges`, `e3-saxo-classic`, `gent-wevelgem`, `dwars-door-vlaanderen`, `ronde-van-vlaanderen` (id atual é `ronde-van-vlaanderen`; manter), `paris-roubaix`, `amstel-gold-race`, `fleche-wallonne`, `liege-bastogne-liege`, `eschborn-frankfurt`, `copenhagen-sprint`, `san-sebastian`, `cyclassics-hamburg`, `bretagne-classic`, `gp-quebec`, `gp-montreal`, `il-lombardia`. Cada um com `date`, `fonte`, `estimatedFields`, `source`, `moments` e `landmarks` como os atuais.

- [ ] **Step 1: Testes (RED)** em `tests/courses2026.test.js`: 21 percursos com ids únicos e ordem cronológica por `RACE_DATES`; distâncias do documento (Great Ocean Road 186 [oficial 186,1; 182,3 nas legendas: usar 186, o recap], Omloop 207, Bruges 203, E3 209, Gent-Wevelgem 241, Dwars 185, Eschborn 210, Copenhagen 228, San Sebastián 221, Cyclassics 205, Bretagne 228, Québec 206, Montréal 214, ambas com circuitos de 10,3 e 13,4 km repetidos); contagens: San Sebastián 7 subidas, Bretagne 3 côtes + circuito, Eschborn 9 subidas, Lombardia 9 subidas; `fonte: 'secundária'` exatamente nas provas Flandres, Dwars, Omloop, Gent-Wevelgem, E3, Bruges e Great Ocean Road; Copenhagen sem nenhuma subida e Bruges sem subidas.
- [ ] **Step 2: Correr e ver falhar.**
- [ ] **Step 3: Implementar** os 13 percursos novos conforme o documento de fontes; `estimatedFields` lista os elementos com comprimento/declive genéricos (E3, Omloop, Gent-Wevelgem, Dwars, Bretagne, Turchino/Capos, Colle dei Pasta/Berbenno). Circuitos repetidos (Québec, Montréal, Copenhagen, Cyclassics, Bretagne, Flèche, Dwars) geram os segmentos repetidos por volta. Atualizar os testes que assumem 8 provas para usar `COURSES2026.length`.
- [ ] **Step 4: Calibrar `PACE`** de cada percurso novo e revisto: acrescentar a `tests/balance2026.test.js` as 21 provas (tempo do vencedor perto do tempo típico indicado em comentário por prova, com os alvos que o utilizador aceitar: usar os tempos reais de 2026 só se constarem de fonte lida; caso contrário, alvo = distância ÷ velocidade média típica da categoria e marcar como estimativa) e ajustar `PACE` até passar. Registar os valores finais.
- [ ] **Step 5: Correr** `npx jest tests/courses2026.test.js tests/percursos2026.test.js tests/balance2026.test.js tests/game.test.js` e a suite completa em segundo plano. Expected: PASS; qualquer outro teste a falhar por assumir 8 provas é corrigido aqui.
- [ ] **Step 6: Commit** (com autorização): `Calendário com as 21 provas de um dia do WorldTour 2026`.

---

### Task 5: Janela de mercado de verão

**Files:**
- Modify: `src/game.js`, `src/market.js`, `src/marketAI.js`, `src/calendar.js`, `src/ui/viewmodel.js` (`marketModel`), `tests/market.test.js`, `tests/marketAI.test.js`, `tests/mercadoJogo.test.js`
- Create: `tests/janelaVerao.test.js`

**Interfaces:**
- Consumes: `windowAt` (Task 1), `buyRider/sellRider/renewRider` (`src/market.js`), `rivalRound` (`src/marketAI.js`).
- Produces:
  - `game.summer = { open: boolean, moves: number }` (`moves` conta compras + vendas do jogador na janela). Abre quando `finishRace` regista a prova de 1 de agosto (San Sebastián) e fecha ao começar a prova seguinte (ou seja, quando `finishRace` regista a prova de 16 de agosto ou `startNextRace` é chamado; usar o primeiro dos dois).
  - `marketModel(game).open` passa a `winter || summer.open`; `marketModel(game).window: 'inverno' | 'verão' | null`; `marketModel(game).movesLeft: number | null`.
  - `buyRider` e `sellRider` recusam (devolvem o jogo igual) quando `summer.open` e `summer.moves >= 2`; incrementam `moves` na janela de verão. Renovações não contam.
  - `rivalRound(game, { summer: true })`: no máximo 1 compra por rival, mesmas proteções (`moved` por ano civil: o conjunto `moved` guarda ids movidos nesse ano, inverno e verão).

- [ ] **Step 1: Testes (RED)** em `tests/janelaVerao.test.js`: (a) depois da prova de 1 de agosto `game.summer.open === true` e o `marketModel.window === 'verão'`; (b) 2 compras/vendas passam, a 3.ª não; renovar não conta; (c) depois de 16 de agosto `summer.open === false` e o mercado volta a ser só de consulta; (d) revisão: o plantel do jogador nunca fica < 16, > 24 nem com < 8 roladores/gregários com `squadProblems` depois de tentar vender os que o bloqueiam; (e) revisão: após simular inverno + verão com semente fixa, nenhum ciclista rival tem mais de 1 movimento nesse ano civil (inverno e verão contados em conjunto).
- [ ] **Step 2: Correr e ver falhar.**
- [ ] **Step 3: Implementar** conforme as interfaces. `startGame`/`newSeason` inicializam `summer: { open: false, moves: 0 }`. O mercado de inverno mantém as regras atuais.
- [ ] **Step 4: Correr** `npx jest tests/janelaVerao.test.js tests/market.test.js tests/marketAI.test.js tests/mercadoJogo.test.js tests/viewmodel.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** (com autorização): `Janela de mercado de verão (agosto)`.

---

### Task 6: Recalibração de prémios, objetivos e contratos com 21 provas

**Files:**
- Modify: `src/finance.js` (prémios, `makeObjectives` escala), `tests/finance.test.js`, `tests/objetivos.test.js`, `tests/objetivosNiveis.test.js`, `tests/mercado.test.js`, `tests/financas.test.js`, `tests/market.test.js`

**Interfaces:**
- Consumes: número de provas do calendário (`COURSES2026.length`).
- Produces: `PRIZES` escalados de forma a manter o rendimento por época de hoje (cada prémio multiplicado por `8 / COURSES2026.length`, arredondado a 2 casas; a tabela atual `[1.0, 0.6, 0.4, 0.25, 0.2, 0.15, 0.12, 0.1, 0.08, 0.05]` é a referência a 8 provas); `makeObjectives` com objetivos de vitórias, pódios e top 5 multiplicados por `COURSES2026.length / 8` (arredondar ao inteiro, mínimo 1).

- [ ] **Step 1: Testes (RED):** `objectiveOptions(1).result` passa a pedir vitórias 2/4/6 (equipa mais forte) e a equipa mais fraca (k>5) top 5 ×2, pódio ×2 e vitórias ×3 conforme o fator; teste de que a soma de prémios de uma época inteira (bot UAE) está dentro de ±20 % da referência de 8 provas.
- [ ] **Step 2: Correr e ver falhar.**
- [ ] **Step 3: Implementar** e voltar a correr a calibração: em `tests/objetivosNiveis.test.js` (10 épocas automáticas) manter os critérios (UAE Ambicioso ≥ 50 %; equipa fraca Seguro > 50 %); se algum falhar, ajustar os alvos por nível (nunca o motor), registar a decisão e os números reais. Em `tests/mercado.test.js` rever o limite da reserva à luz dos novos números e registar o valor medido. Se o tempo da suite subir demasiado, reduzir o nº de épocas simuladas nos testes onde a conclusão se mantém e registar o tempo total.
- [ ] **Step 4: Correr** a suite completa em segundo plano. Expected: todas passam; anotar nº de testes e tempo.
- [ ] **Step 5: Commit** (com autorização): `Prémios e objetivos recalibrados para 21 provas`.

---

### Task 7: Ecrãs, documentação e verificação final

**Files:**
- Modify: `src/ui/viewmodel.js`, `src/ui/CalendarScreen.js`, `src/ui/DashboardScreen.js`, `src/ui/BriefingScreen.js`, `src/ui/MarketScreen.js`, `src/ui/FinanceScreen.js`, `App.js`, `tests/viewmodel.test.js`, `docs/2026-12-23-gestao-ciclismo-design.md`

**Interfaces:**
- Consumes: `game.date`, `calendar[i].date`, `game.summer`, `marketModel.window/movesLeft`, `course.fonte`, `course.estimatedFields`, `yearOf`.
- Produces (`viewmodel.js`):
  - `calendarModel(game)` passa a devolver `[{ index, name, km, date, month, done, winner, myBest, next, fonte }]` e `calendarByMonth(game): [{ month: 'março', year, races: [...], windows: ['mercado de verão'] }]` com as janelas de inverno (jan–1.ª prova), verão (1–15 ago) e o fim dos contratos (31 dez).
  - `dashboardModel(game).today: 'DD de mês'` e `.daysToNext: number | null`.
  - `briefingModel(game, i).dataNote: string` — "Dados do percurso: oficiais." ou "Dados do percurso: parcialmente secundários/estimados (lista)".
  - `rosterModel`/`financeModel` mostram contratos como "até <ano civil>" (`yearOf(contractEnd)`).

- [ ] **Step 1: Testes (RED)** em `tests/viewmodel.test.js` para os modelos acima (por exemplo: o mês de Strade Bianche é `março`; `daysToNext` no início é a diferença para a data da 1.ª prova; `dataNote` do Roubaix é "oficiais" e do E3 menciona "secundários"; o ano do contrato com `contractEnd = 3` na época 1 é 2028).
- [ ] **Step 2: Correr e ver falhar.**
- [ ] **Step 3: Implementar** os modelos e ecrãs: Calendário por meses (rolável, sem scroll horizontal a 375 px), Painel com a data e "próxima prova em N dias", Briefing com a nota de origem, Mercado com faixa da janela ("Janela de inverno" / "Janela de verão: restam N movimentos" / "fechado") e `App.js` a abrir o mercado de verão a partir do Painel quando `summer.open` (botão "Mercado (janela de verão)").
- [ ] **Step 4: Documentação:** atualizar "Estado atual" de `docs/2026-12-23-gestao-ciclismo-design.md` (21 provas, datas, condição por dias, janelas, proveniência dos percursos, estimativas assumidas, valores medidos de calibração).
- [ ] **Step 5: Verificação final:** `npx jest` completo em segundo plano; `npx expo export --platform android --output-dir <scratchpad>/expN`; browser a 375×812 (Novo jogo → pré-época → começar → Painel com data → Calendário por meses → jogar/forçar até 1 de agosto marcando `calendar[i].done` no jogo gravado → janela de verão → fim de época → Nova época); repor `desktop`. Rever com `superpowers:requesting-code-review` e registar rulings e deferred minors.
- [ ] **Step 6: Commit** (com autorização): `Ecrãs do calendário anual, documentação e verificação`.
