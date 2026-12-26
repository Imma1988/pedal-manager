# Volta por etapas (Paris-Nice) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Paris-Nice (8 etapas) entra no calendário como uma prova com etapas, geral por tempo, contrarrelógio por equipas, simulação de etapa/volta e ecrãs novos.

**Architecture:** A entrada de calendário da volta tem `kind: 'stages'` e `stages[]`; o campo `done`/`result.positions` da entrada continua a ser o resultado final (a geral), por isso classificações, objetivos, prémios e janela de verão reutilizam o caminho de `finishRace`. Cada etapa corre no motor atual; um módulo novo (`src/stageRaces.js`) tem os percursos e as regras puras da volta (geral, contrarrelógio por equipas). A lógica de jogo fica em `src/game.js` (`finishStage`), a UI segue os ecrãs existentes.

**Tech Stack:** Expo/React Native, Jest. Pure JS em `src/` (sem React).

**Spec:** `docs/superpowers/specs/2026-12-26-volta-por-etapas-design.md`

## Global Constraints
- Português de Portugal em todos os textos e documentos; identificadores de código em inglês quando já for o padrão.
- Nada se inventa nos percursos: dado não oficial → `estimate: true` + `estimatedFields`; registar fontes em `docs/superpowers/specs/2026-12-26-paris-nice-fontes.md`.
- As 21 clássicas (`COURSES2026`) não mudam. O motor (`createRace`, `stepKm`) não muda.
- `GAME_VERSION` passa a 8. Valores de jogo (pesos, prémios, 4.º ciclista no CRE) são estimativas assumidas, ditas como tal na UI/docs.
- Paris-Nice: 8 etapas, 7 ciclistas por equipa, mesmos todos os dias, 22 provas na época. Etapa 3 = contrarrelógio por equipas (tempo do 4.º a cortar a meta para todos). Pontos: geral tabela `POINTS`; etapa 8-5-3 aos 3 primeiros. Prémios: geral `prizeFor×2`, etapa `prizeFor×0,25` (top 10). Datas: 8–15 mar 2026, 7–14 mar 2027 (percurso de 2026 repetido; dia da semana mantido de 2028 em diante).
- Commits só quando o utilizador pedir; identidade `git -c user.name="Emanuel Teixeira" -c user.email="imateixeira23054@gmail.com"`, trailer `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Ambiente: `export PATH="$HOME/.local/bin:$HOME/.local/share/node/bin:$PATH"`; `cd /Users/emanuelteixeira/Dev/gestao-ciclismo/app-ciclismo`; suite completa ≈ 4 min (correr em segundo plano).

## Review Focus
- Ciclista lesionado antes/durante a volta: sai das etapas seguintes e da geral; a equipa corre com menos de 7 e o motor não rebenta (uma equipa com < 4 ciclistas no CRE ainda recebe tempo).
- Equipa do jogador com ciclista a menos que o mínimo para o contrarrelógio: usar o último ciclista disponível em vez do 4.º.
- Gravar a meio da volta, fechar e continuar: a etapa atual e a convocatória fixa mantêm-se (gravação v8 com `stages`).
- Fim de época com volta incompleta nunca acontece (`isSeasonOver` exige a volta `done`); "Simular a volta" termina-a de uma vez.
- Empates de tempo na geral (mesmo grupo): desempate determinístico (última etapa, depois id).

---

### Task 1: Percursos de Paris-Nice e datas
**Files:** Create `src/stageRaces.js`, `docs/superpowers/specs/2026-12-26-paris-nice-fontes.md`, `tests/stageRaces.test.js`; Modify `src/calendar.js`.

**Interfaces — Produces:**
- `PARIS_NICE = { id: 'paris-nice', name: 'Paris-Nice', stages: Course[8] }` em `src/stageRaces.js`; cada etapa é um `buildCourse(...)` com `id: 'paris-nice-1'…'paris-nice-8'`, `name`, `fonte`, `estimatedFields`, e `ttt: true` só na etapa 3. `stageCourseById(id)`.
- `STAGE_RACES = [PARIS_NICE]`; `isStageRace(courseId): boolean`.
- Em `src/calendar.js`: `raceDate('paris-nice', year)` devolve o dia da 1.ª etapa (2026-03-08; 2027-03-07; ≥2028 regra do dia da semana já existente) e `stageDates(courseId, year): string[8]` (8 dias seguidos).

- [ ] **Step 1: Procurar as subidas e perfil de cada etapa** (Cyclingnews/Domestique/Cyclingstage, páginas de etapas de 2026). Escrever o documento de fontes: por etapa, km oficial, subidas (nome, km, %, posição) e o que ficou estimado. Não inventar: lacuna → estimado e dito.
- [ ] **Step 2: Testes (falham)** em `tests/stageRaces.test.js`: `PARIS_NICE.stages.length === 8`; km totais ≈ 1245 (±8, arredondamento a km inteiros) e cada etapa dentro de ±1 km da distância oficial indicada nas Global Constraints/spec; só a etapa 3 tem `ttt`; `raceDate('paris-nice', 2026) === '2026-03-08'`, 2027 `'2027-03-07'`; `stageDates` devolve 8 datas consecutivas; ids `paris-nice-N` únicos e cada percurso válido (`totalKm` inteiro, troço final `final`).
- [ ] **Step 3: Implementar** `src/stageRaces.js` (usar `buildCourse`/o helper de `courses2026.js` se exportável; senão exportá-lo) e `RACE_DATES`/`RACE_DATES_2027` com `'paris-nice'` em `calendar.js`, mais `stageDates`.
- [ ] **Step 4:** `npx jest tests/stageRaces.test.js tests/calendar.test.js` — Expected: PASS.

### Task 2: Regras puras da volta (geral e contrarrelógio por equipas)
**Files:** Modify `src/stageRaces.js`; Test `tests/stageRaces.test.js` (acrescentar).

**Interfaces — Produces:**
- `teamTimeTrialResults(positions: {riderId, teamId, position, timeSec}[], nth = 4): positions[]` — cada equipa recebe o `timeSec` do `nth`-ésimo ciclista (se tiver menos, o último) para todos os seus ciclistas; devolve posições reordenadas (desempate por id) com `position` 1..n.
- `generalClassification(stageResults: positions[][], outIds: string[] = []): { riderId, teamId, timeSec, position }[]` — soma de tempos dos ciclistas presentes em todas as etapas não-abandonadas; quem abandonou fica fora; desempate: posição na última etapa, depois id.
- `STAGE_POINTS = [8, 5, 3]`, `STAGE_PRIZE_FACTOR = 0.25`, `GC_PRIZE_FACTOR = 2`.

- [ ] **Step 1: Testes (falham):** (a) CRE: equipa A com tempos 100,101,102,110,120 → todos recebem 110; equipa com 3 ciclistas recebe o tempo do 3.º; posições 1..n sem buracos; (b) geral soma tempos de 3 etapas com 2 equipas; quem falta numa etapa sai da geral; (c) empate de tempo total desempata pela última etapa, depois id; resultado idêntico em chamadas repetidas.
- [ ] **Step 2: Implementar** as funções puras (sem mutar argumentos).
- [ ] **Step 3:** `npx jest tests/stageRaces.test.js` — Expected: PASS.

### Task 3: Calendário com a volta e estado do jogo (v8)
**Files:** Modify `src/game.js`, `src/finance.js` (`RACES_SCALE`, textos "de N"), `src/storage.js` (usa `GAME_VERSION`, nada a mudar além do valor); Test `tests/game.test.js`, `tests/calendar.test.js`, testes que assumem 21 provas.

**Interfaces — Produces** (em `src/game.js`):
- `GAME_VERSION = 8`.
- Entrada de volta no `calendar`: `{ courseId: 'paris-nice', kind: 'stages', date, done: false, result: null, lineup: null, out: [], stages: [{ courseId: 'paris-nice-N', date, done: false, result: null }] }`. As clássicas ficam sem `kind`.
- `buildCalendar(year): Entry[]` — as 21 clássicas + a volta, por ordem de `date` (a volta entra entre Strade Bianche e Milano-Sanremo em 2026). Usada por `startGame` e `newSeason`.
- `currentRace(game)` devolve também `stage: { index, count, course }` quando a entrada é `kind: 'stages'` (etapa atual = 1.ª não feita); `course` passa a ser o percurso da etapa atual.
- `raceSeed(game, index, stage = 0)`: igual ao atual quando `stage = 0` e a prova é de um dia; para voltas soma `stage * 7` para sementes distintas por etapa.
- Total de provas = `calendar.length` (22): `RACES_SCALE` e os textos dos objetivos passam a usar `22`.

- [ ] **Step 1: Testes (falham):** `startGame(1).calendar.length === 22`; a entrada `paris-nice` existe, está entre Strade Bianche e Milano-Sanremo, tem 8 `stages` com datas 8–15 mar 2026; `newSeason` mantém 22 entradas e a volta com datas de 2027; `currentRace` na volta devolve `stage.index 0, count 8`; `GAME_VERSION === 8`; textos dos objetivos dizem "de 22". Atualizar os testes que fixavam 21.
- [ ] **Step 2: Implementar** `buildCalendar`, `currentRace`/`raceSeed` e a escala dos objetivos.
- [ ] **Step 3:** `npx jest tests/game.test.js tests/calendar.test.js tests/finance.test.js tests/objetivos*.test.js tests/storage.test.js` — Expected: PASS (corrigir os que dependem de 21).

### Task 4: Convocatória fixa e campo de cada etapa
**Files:** Modify `src/game.js`; Test `tests/volta.test.js` (novo).

**Interfaces — Produces:**
- `raceField(game, index, playerLineup, stage = 0)`: numa volta, a convocatória do jogador na etapa 0 é `playerLineup`/sugestão e fica gravada em `entry.lineup` por `finishStage`; nas etapas seguintes usa `entry.lineup` sem os ciclistas em `entry.out` (equipas sem os lesionados); as rivais escolhem uma vez (para a etapa 1) e mantêm a convocatória a volta toda (guardar em `entry.lineups[teamId]`). Ciclistas em `entry.out` nunca entram.
- Etapas `ttt`: todos os ciclistas têm a ordem `seguir`; o motor corre o percurso plano de 23,5 km com o esforço de equipa escolhido.

- [ ] **Step 1: Testes (falham)** em `tests/volta.test.js`: campo da etapa 1 tem 10 equipas × 7; depois de gravar a convocatória, a etapa 2 tem os mesmos 7 por equipa; com um ciclista em `out` a equipa tem 6 e não o inclui; as rivais não trocam de ciclistas entre etapas.
- [ ] **Step 2: Implementar** (guardar `lineups` por equipa na entrada ao fechar a etapa 1).
- [ ] **Step 3:** `npx jest tests/volta.test.js` — Expected: PASS.

### Task 5: Fechar uma etapa e a volta
**Files:** Modify `src/game.js`; Test `tests/volta.test.js`.

**Interfaces — Consumes:** `teamTimeTrialResults`, `generalClassification`, `STAGE_POINTS`, `restDays`, `afterRace`, `results`, `injuriesFromLog`. **Produces:**
- `finishStage(game, index, raceState): game` — grava o resultado da etapa (CRE usa `teamTimeTrialResults`), aplica desgaste/forma/moral/lesões/treino como `finishRace` e 1 dia de recuperação antes da etapa seguinte (`restDays` com a diferença de datas), adiciona lesionados a `entry.out`, soma prémios de etapa (`prizeFor×0,25`, top 10) e pontos de etapa; quando a 8.ª fecha: calcula `generalClassification`, define `entry.result = { positions: geral, progress, prize }`, `entry.done = true`, prémio geral `prizeFor×2`, atualiza `wins/podiums/top5` pela geral, e aplica a janela de verão como em `finishRace`.
- `simulateStage(game, index, lineup?)` e `simulateTour(game, index, lineup?)` — usam `createSession`/`simulateRace` com as ordens por omissão; `simulateTour` encadeia `finishStage` até a volta acabar (ficheiro `src/ui/session.js` ou helper em `game.js` sem React).
- `standings(game)` conta, para a volta, os pontos de etapa (8-5-3) e os da geral (`POINTS`).

- [ ] **Step 1: Testes (falham):** (a) fechar a etapa 1 deixa `entry.done false`, `stages[0].done true`, fadiga >0 nos que correram, 1 dia de recuperação aplicado antes da etapa 2; (b) lesionado numa etapa entra em `out` e não aparece na seguinte nem na geral; (c) fechar as 8 etapas: `entry.done`, `result.positions` ordenado por tempo total, `finance.wins` sobe se um ciclista teu ganha a geral, prémio total = soma etapas + geral; (d) `simulateTour` de um jogo novo termina a volta, determinístico (mesmo resultado com a mesma semente); (e) CRE: todos os ciclistas da mesma equipa têm o mesmo tempo na etapa 3; (f) `standings` inclui pontos de etapa; (g) `isSeasonOver` só é verdadeiro com a volta `done`.
- [ ] **Step 2: Implementar.** Reutilizar o corpo de `finishRace` extraindo as partes comuns (efeitos de condição, prémios, objetivos, janela de verão) para funções internas partilhadas, sem mudar o comportamento das clássicas (os testes existentes têm de continuar a passar).
- [ ] **Step 3:** `npx jest tests/volta.test.js tests/game.test.js tests/janelaVerao.test.js tests/condition.test.js` — Expected: PASS.

### Task 6: Modelos de vista da volta
**Files:** Modify `src/ui/viewmodel.js`; Test `tests/viewmodel.test.js`, `tests/volta.test.js`.

**Interfaces — Produces:** `dashboardModel` e `briefingModel` ganham `stageRace: { stages: [{ index, name, km, type: 'plana'|'colinas'|'montanha'|'contrarrelógio', done }], current, count } | null`; `calendarModel` indica "etapa N de 8" e a geral parcial; novo `stageResultModel(game, index, stage)` (resultado da etapa + `general: [{ position, name, teamName, gapSec, mine }]` top 10 + a melhor posição do jogador) e `tourResultModel(game, index)` (geral final, pódio, prémios); `startListModel` aceita a etapa (usa a convocatória da volta).

- [ ] **Step 1: Testes (falham):** briefing de uma volta tem 8 etapas com km e o aviso de CRE; dashboard na etapa 3 diz "etapa 3 de 8"; `stageResultModel` mostra o líder da geral com diferença 0 e o jogador com a sua posição; `calendarModel` marca a volta com o progresso.
- [ ] **Step 2: Implementar.** Tipo de etapa derivado do percurso (`ttt` → contrarrelógio; ≥2 subidas ou final em subida → montanha; subidas curtas → colinas; senão plana).
- [ ] **Step 3:** `npx jest tests/viewmodel.test.js tests/volta.test.js` — Expected: PASS.

### Task 7: Ecrãs e fluxo da volta
**Files:** Modify `App.js`, `src/ui/BriefingScreen.js`, `src/ui/DashboardScreen.js`, `src/ui/CalendarScreen.js`, `src/ui/ResultScreen.js`, `src/ui/RaceScreen.js`, `src/ui/LineupScreen.js` (só se preciso); Create `src/ui/StageResultScreen.js` (resultado da etapa + geral), `src/ui/TourResultScreen.js` (final).

**Interfaces — Consumes:** modelos da Task 6, `finishStage`, `simulateStage`, `simulateTour`, `raceField(..., stage)`.

- [ ] **Step 1: Resumo** lista as 8 etapas (km, tipo) e o aviso do CRE; botão "Escolher equipa" só na etapa 1; nas seguintes o fluxo é Painel → Resumo da etapa → Largar (sem nova convocatória), com "Simular etapa" e "Simular a volta".
- [ ] **Step 2: Corrida** usa `raceField(game, index, lineup, stage)` e `raceSeed(game, index, stage)`; título "Paris-Nice · etapa N"; no CRE mostra só o controlo de esforço de equipa (sem ordens individuais), pausa só no início.
- [ ] **Step 3: Resultado da etapa** (`StageResultScreen`): resultado da etapa e geral (top 10 + a tua melhor), "Próxima etapa" ou, na 8.ª, `TourResultScreen` com geral final, pódio e prémios. `Android back` não deixa sair a meio sem confirmar (como a corrida).
- [ ] **Step 4: Painel/Calendário** mostram "etapa N de 8" e a geral parcial; texto "Prova 7 de 22".
- [ ] **Step 5: Verificação:** `npx expo export --platform android --output-dir <scratchpad>/expN` — Expected: bundle OK; verificar no browser (375 px): novo jogo → começar a época → chegar à volta (editar o calendário no `localStorage` para marcar as clássicas anteriores como `done`, se preciso) → jogar a etapa 1, simular a 2, jogar o CRE, "Simular a volta", ver a geral final; consola sem erros.

### Task 8: Equilíbrio, regressões e documentos
**Files:** Create `tests/balanceVolta.test.js`; Modify `docs/2026-12-23-gestao-ciclismo-design.md` ("Estado atual"), restantes testes afetados.

- [ ] **Step 1: Teste de equilíbrio (falha primeiro, se aplicável):** em 6 sementes, uma volta completa tem: líder da geral = ciclista de uma das 3 melhores equipas em ≥ 4/6; diferença do 10.º da geral ao líder entre 1 e 15 min; nenhuma equipa com < 4 ciclistas a terminar; tempos de etapa plausíveis (média km/h por tipo de etapa). Se os limites forem irrealistas, ajustar com justificação no teste e no documento (valores de jogo).
- [ ] **Step 2:** Suite completa em segundo plano (`npx jest > <scratchpad>/full-volta.log 2>&1`); corrigir o que depender do calendário a 22 provas, das gravações v8 e dos pontos. Expected: todas as suites passam.
- [ ] **Step 3:** Atualizar "Estado atual" (volta, regras de jogo e estimativas, fontes, o que ficou fora) e a lista "Adiado" (outras voltas, camisolas, bónus de tempo, Grandes Voltas).
- [ ] **Step 4:** Perguntar ao utilizador se quer commit (e push/merge).
