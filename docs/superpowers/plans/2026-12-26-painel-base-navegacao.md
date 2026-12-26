# Painel como base e navegação por separadores — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O painel passa a ser a base do jogo (próxima prova com convocatória já feita, atenção, último resultado), com barra de 5 separadores; largar é um toque e o resultado aparece no painel.

**Architecture:** Só camada de apresentação e navegação. Lógica nova e testável em `src/ui/viewmodel.js` (`dashboardModel` ganha `prep`, `attention`, `lastResult`); o estado de navegação continua em `App.js` (`screen`), com um `lineupDraft` por prova. Ecrãs existentes (convocatória, briefing, resultados) são reaproveitados como ecrãs de consulta que voltam ao painel. Motor, regras e gravações (`GAME_VERSION` 8) não mudam.

**Tech Stack:** React Native 0.88 + Expo SDK ~58, `react-native-svg` (já instalado), Jest (`tests/**/*.test.js`).

**Spec:** `docs/superpowers/specs/2026-12-26-painel-base-navegacao-design.md`

## Global Constraints

- Texto em pt-PT; identificadores de código em inglês, strings de domínio em português.
- Não alterar `src/game.js`, `src/engine.js`, regras nem o formato da gravação (`GAME_VERSION` = 8).
- Sem dependências novas (ícones: texto/`react-native-svg`). Não migrar para Expo Router: o projeto navega por estado em `App.js` (decisão tomada nas fases anteriores; `AGENTS.md` do Expo Router não se aplica aqui).
- Tema em `src/ui/theme.js` (cores, `SP`, `R`, `F`); toques ≥ 44 px; `accessibilityRole`/`accessibilityLabel` em todos os controlos novos.
- Node: `export PATH="$HOME/.local/bin:$HOME/.local/share/node/bin:$PATH"`; sem `timeout` no macOS; suite completa ≈ 245 s (em segundo plano, log no scratchpad).
- Android "voltar": separador → Painel; Painel → início; corrida mantém a confirmação.
- Commits só com autorização expressa do utilizador (passos de commit abaixo são "quando autorizado").

## Review Focus

1. Última prova da época (sem próxima prova): o cartão principal passa a "Ver balanço da época" e `prep` é `null` — não pode rebentar.
2. Volta em curso, etapas 2–8: sem convocatória editável (`fixed: true`); depois de abandonos o resumo mostra só os que seguem em prova.
3. Convocatória inválida (menos de 7, sem líder, lesionado escolhido): "Largar" e "Simular" ficam desativados e a zona "Atenção" explica porquê.
4. `lineupDraft` de uma prova não pode vazar para a seguinte nem para a época seguinte (reinicia quando muda `index`/época).
5. Fases fechadas (início, escolha de equipa, pré-época, ofertas, balanço) e corrida não mostram a barra de separadores; mercado só de consulta fora da pré-época mantém o aviso.

---

### Task 1: Modelo do painel (`prep`, `attention`, `lastResult`)

**Files:**
- Modify: `src/ui/viewmodel.js` (`dashboardModel`)
- Test: `tests/painel.test.js` (novo)

**Interfaces:**
- Consumes: `currentRace`, `initialSelection(game, index)`, `lineupModel(game, index, selection)` (`{chosen,size,leaderId,canStart,...}`), `resultModel`, `stageResultModel`, `entryInfo`, `stageIndexOf`, `raceField`.
- Produces: `dashboardModel(game, selection?)` devolve, além do que já devolve:
  - `nextRace.prep: null | { chosen:number, size:number, leaderName:string|null, canStart:boolean, fixed:boolean, followers:string[] }` — `fixed` é `true` em etapas 2–8 (nesse caso `followers` são os nomes dos ciclistas que ainda seguem em prova e `chosen`/`size` refletem-nos); `null` sem próxima prova.
  - `attention: { id:'injured'|'lineup', text:string, target:'plantel'|'lineup' }[]`
  - `lastResult: null | { kind:'race'|'stage'|'tour', index:number, stage:number|null, raceName:string, best:{ position:number, name:string }|null, prize:number|null }` — o último item concluído do calendário (`kind:'stage'` se for etapa intermédia de uma volta em curso; `'tour'` se a volta terminou).

- [ ] **Step 1: Escrever os testes que falham** em `tests/painel.test.js` (usar `startGame`/`startSeason` como `tests/viewmodel.test.js`; `playEntry` de `tests/helpers/playRace.js`):
  - `prep` para a 1.ª prova com seleção omitida: `chosen === 7`, `leaderName` não nulo, `canStart === true`, `fixed === false`.
  - `prep` com seleção de 6 ciclistas e sem líder: `canStart === false` e `attention` contém `{ id:'lineup', target:'lineup' }`.
  - `attention` contém `{ id:'injured', target:'plantel' }` quando há um lesionado no plantel.
  - Depois de `playEntry(g, i)` numa clássica: `lastResult.kind === 'race'`, `raceName` igual ao da prova, `best.position >= 1`; antes de qualquer prova `lastResult === null`.
  - Volta: depois de `simulateStage` da etapa 1, `lastResult.kind === 'stage'`, `stage === 0` e `nextRace.prep.fixed === true`; depois da volta completa `lastResult.kind === 'tour'`.
  - Fim da época: `nextRace === null`, sem exceções, `lastResult` não nulo.
- [ ] **Step 2: Correr e ver falhar** — `npx jest tests/painel.test.js` — Expected: FAIL (`prep`/`attention`/`lastResult` indefinidos).
- [ ] **Step 3: Implementar** os três campos em `dashboardModel(game, selection)`. `prep` usa `lineupModel` com `selection ?? initialSelection(game, race.index)` na 1.ª etapa e `raceField(game, index, undefined, stage.index)` nas seguintes. `lastResult` percorre `game.calendar` de trás para a frente até ao último `done` (ou última etapa `done` de uma volta em curso); `best` vem da lista `mine` de `resultModel`/`stageResultModel` (primeiro item); `prize` em M€ vindo de `entry.result.prize` (ou da etapa). Textos de `attention` em pt-PT: "N lesionado(s) no plantel", "Convocatória incompleta: falta …".
- [ ] **Step 4: Correr e ver passar** — `npx jest tests/painel.test.js tests/viewmodel.test.js` — Expected: PASS.
- [ ] **Step 5: Commit (quando autorizado)** — `git add tests/painel.test.js src/ui/viewmodel.js`.

### Task 2: Barra de separadores e navegação (sem Menu)

**Files:**
- Create: `src/ui/TabBar.js`, `src/ui/GameScreen.js`
- Modify: `src/ui/layout.js` (`Screen` aceita `tabs` e reserva a altura da barra), `App.js`, `src/ui/SeasonEndScreen.js`, `src/ui/PreseasonScreen.js` (remover/trocar o botão "Menu" por "Jogo")
- Delete: `src/ui/MenuScreen.js`
- Test: `tests/painel.test.js` (função pura `tabOf`)

**Interfaces:**
- Produces: `TabBar({ active, onSelect, marketOpen })` com `active ∈ 'painel'|'plantel'|'calendario'|'mercado'|'financas'`; `GameScreen({ note, onCopy, onSaves, onNewGame, onBack })` (as 3 ações do antigo menu; "Novo jogo" com aspeto destrutivo); em `src/ui/viewmodel.js` exportar `tabOf(screenName): string|null` (mapa ecrã→separador; `null` para ecrãs sem barra: `home, saves, teamSelect, preseason, offers, seasonEnd, race, game`).
- Consumes: `marketModel(game).open`, ecrãs `PlantelScreen`, `CalendarScreen`, `MarketScreen`, `FinanceScreen`, `StandingsScreen` (já existentes, com `onBack`).

- [ ] **Step 1: Teste** `tabOf`: `tabOf('dashboard') === 'painel'`, `plantel→'plantel'`, `calendar→'calendario'`, `standings→'calendario'`, `market→'mercado'`, `finance→'financas'`, `race→null`, `preseason→null`, `seasonEnd→null`, `home→null`.
- [ ] **Step 2: Falhar** — `npx jest tests/painel.test.js -t tabOf` — FAIL.
- [ ] **Step 3: Implementar** `tabOf`; `TabBar` com 5 itens (ícone vetorial simples com `react-native-svg` + etiqueta ≥ 11 px… usar 12 px, área ≥ 48 px, `accessibilityRole="tab"` e `accessibilityState.selected`); `Screen` ganha prop `tabs` (renderiza a barra por baixo do rodapé) ; `App.js`: separadores mudam `screen` para `{name}` (sem `from`), mercado a partir do separador usa `{name:'market', tab:true}` (o mercado da pré-época mantém-se sem `tab`), "Voltar" dos ecrãs de separador desaparece (passam a depender da barra), `Classificações` abre-se com `{name:'standings'}` a partir do painel/calendário com "Voltar" ao ecrã de origem. `openMenu` → `openGame(from)` mostra `GameScreen`. Atualizar o `BackHandler`: separador → Painel; `game` → ecrã de origem.
- [ ] **Step 4: Passar** — `npx jest tests/painel.test.js tests/viewmodel.test.js` — PASS.
- [ ] **Step 5: Bundle** — `npx expo export --platform android --output-dir <scratchpad>/expN` — Expected: "Exported".
- [ ] **Step 6: Commit (quando autorizado).**

### Task 3: Painel novo (`DashboardScreen`)

**Files:**
- Modify: `src/ui/DashboardScreen.js`, `src/ui/layout.js` (cartão `Card`, se necessário), `App.js` (props do painel)
- Test: sem teste novo de UI (ecrã de apresentação); cobertura via Task 1 e verificação no browser (Task 6)

**Interfaces:**
- Consumes: `dashboardModel(game, selection)` (Task 1), `TabBar` (Task 2).
- Produces: `DashboardScreen({ model, onLargar, onLineup, onInfo, onSimulate, onSimulateTour, onSeasonEnd, onResult, onGame, onStandings, onAttention, simulating })`.

- [ ] **Step 1: Implementar** o painel pela ordem do spec: cabeçalho (equipa, data, posição/pontos, botão "Jogo"); cartão da próxima prova (perfil, linha de convocatória "7/7 · líder X" ou "Seguem N em prova", botões **Largar** primário, **Convocatória** e **Percurso e rivais** secundários — o primeiro oculto se `prep.fixed`; "Simular a etapa/prova" e "Simular a volta" como ação terciária; `Largar`/`Simular` desativados se `!prep.canStart`; sem próxima prova → "Ver balanço da época"); "Atenção" (só se houver itens, cada um tocável); "Último resultado" (cartão curto + "Ver classificação completa ›"); objetivos em cartões com progresso; tabela das equipas (top 5 + minha) com "Ver tudo ›". Remover o rodapé fixo atual (a ação principal vive no cartão; a barra de separadores ocupa o fundo). Manter avisos de reformas/mercado (`report`, `marketReport`) no topo.
- [ ] **Step 2: Bundle** — `npx expo export ...` — Expected: "Exported".
- [ ] **Step 3: Commit (quando autorizado).**

### Task 4: Fluxo da prova dentro do painel

**Files:**
- Modify: `App.js`, `src/ui/BriefingScreen.js`, `src/ui/LineupScreen.js`, `src/ui/ResultScreen.js`, `src/ui/StageResultScreen.js`
- Test: `tests/painel.test.js` (lógica pura extraída, ver abaixo)

**Interfaces:**
- Produces: em `src/ui/viewmodel.js`, `draftFor(draft, game, index): { riderIds, leaderId }` — devolve `draft` se pertencer à mesma `(season,index)`, senão `initialSelection(game, index)`; `App.js` guarda `lineupDraft = { season, index, selection }`.
- Consumes: `toggleSelection`, `setLeader`, `initialSelection`, `closeSummer`, `finishRace`, `finishStage`, `simulateStage`, `simulateTour`, `createSession`/`simulateRace`.

- [ ] **Step 1: Teste** `draftFor`: devolve a sugestão para prova/época diferentes; devolve o rascunho para a mesma; um rascunho de outra época é ignorado.
- [ ] **Step 2: Falhar** — `npx jest tests/painel.test.js -t draftFor` — FAIL.
- [ ] **Step 3: Implementar** `draftFor` e ligar em `App.js`: **Largar** (painel) → `closeSummer`, depois `race` com `lineup = draftFor(...)` (`stage` conforme a etapa); **Convocatória** → ecrã `lineup` (convocatória reaproveitada) cujo botão principal passa a "Confirmar" e **volta ao painel** guardando o rascunho; remover "Largar"/"Simular" do rodapé da convocatória e deixar "Sugestão" como `TextButton`; **Percurso e rivais** → `briefing` só de consulta (sem rodapé "Escolher equipa"/"Largar"/"Simular", com "Voltar" ao painel; mantém "Ver equipas e corredores"); **Simular** (painel) usa o código de simulação que hoje está no briefing/convocatória, e vai para o painel; `onFinish` da corrida e as simulações vão **para o painel** (`dashboard`), não para `result`/`stageResult`; "Último resultado" abre `result`/`stageResult` (reaproveitados) com "Voltar" ao painel (substitui "Continuar"/"Ver resultado final"); `toDashboard` continua a encaminhar para `offers`/`preseason`/`seasonEnd`; depois da última prova, voltar ao painel mostra o cartão do resultado e o botão "Ver balanço da época".
- [ ] **Step 4: Passar** — `npx jest tests/painel.test.js` — PASS.
- [ ] **Step 5: Bundle** — `npx expo export ...` — Expected: "Exported".
- [ ] **Step 6: Commit (quando autorizado).**

### Task 5: Convocatória mais legível

**Files:**
- Modify: `src/ui/LineupScreen.js`
- Test: sem teste novo (apresentação); verificada no browser

- [ ] **Step 1: Implementar** uma legenda curta por cima da lista que explique as duas barras de cada ciclista (usar os nomes já existentes no modelo `lineupModel`, sem inventar significados; se o modelo não os expõe, adicioná-los ao modelo e cobrir em `tests/painel.test.js`); texto de apoio não só por cor (rótulo junto à barra); rodapé compacto: contador + **Confirmar** (principal) + "Sugestão" como link; área de toque da caixa de seleção ≥ 44 px.
- [ ] **Step 2: Bundle** — `npx expo export ...` — Expected: "Exported".
- [ ] **Step 3: Commit (quando autorizado).**

### Task 6: Regressão, verificação no browser e documentos

**Files:**
- Modify: `docs/2026-12-23-gestao-ciclismo-design.md` ("Estado atual"), testes existentes que dependam de `MenuScreen`/`dashboardModel` (se algum)

- [ ] **Step 1: Suite completa** em segundo plano — `npx jest > <scratchpad>/jest-painel.log 2>&1` — Expected: todas as suites passam; corrigir qualquer falha por teste-primeiro.
- [ ] **Step 2: Bundle** — `npx expo export --platform android --output-dir <scratchpad>/expN` — Expected: "Exported".
- [ ] **Step 3: Browser a 375 px** (`http://localhost:8081`, repor `desktop` no fim): painel → **Largar** com a sugestão (1 toque); mudar convocatória e voltar ao painel; resultado no painel e detalhe a partir do cartão; volta Paris-Nice completa (8 etapas, convocatória fixa a partir da 2.ª); fim de época; separadores e "Jogo" (guardar cópia, jogos gravados, novo jogo); a barra não aparece na corrida nem nas fases fechadas; Android "voltar" por separadores (simulado com `BackHandler` ou inspeção do código).
- [ ] **Step 4: Documentos** — atualizar "Estado atual" com o painel-base; adicionar "Rulings" e "Deferred minors" ao fim do plano executado.
- [ ] **Step 5: Commit (quando autorizado).**

## Rulings tomados ao escrever o plano

- "Atenção" v1 só tem lesionados e convocatória inválida: fadiga, contratos a acabar e objetivos em risco precisam de limiares de jogo que ainda não existem; ficam para depois (custa: o ecrã mostra menos avisos do que o spec sugere).
- Classificações deixam de ter separador próprio e abrem-se a partir do painel/calendário (como no spec).
- Mantém-se a navegação por estado em `App.js` em vez de Expo Router (custa: o `AGENTS.md` do projeto recomenda Router, mas migrar agora é um projeto à parte).
