# Finanças, patrocinador e despedimento (passo 3) — plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: usar superpowers:executing-plans (ou subagent-driven-development) para implementar este plano tarefa a tarefa. Os passos usam caixas `- [ ]`.

**Objetivo:** dar à equipa do jogador um orçamento com uma decisão (nível de treino), objetivos do patrocinador, reputação de treinador e despedimento com propostas de outras equipas, sem o jogo acabar.

**Arquitetura:** um módulo puro novo `src/finance.js` guarda as regras (salários estimados, orçamentos, prémios, objetivos, reputação, propostas). O estado vive em `game.finance`. `src/game.js` chama-o em `startGame`, `startSeason` (novo), `finishRace` e `newSeason`; o nível de treino escolhido altera a taxa de treino (`trainRider`) e a recuperação de fadiga só da equipa do jogador. A UI ganha `PreseasonScreen` (decisão pré-época) e `OffersScreen` (propostas) e mostra orçamento/objetivos no painel e no fim de época. O motor não muda.

**Tecnologias:** JavaScript puro em `src/` (sem React, testável em Node/Jest), React Native + Expo na UI, `jest-expo`.

**Spec:** `docs/superpowers/specs/2026-12-25-financas-e-patrocinador-design.md`

## Restrições globais

- Textos em português de Portugal; identificadores em inglês.
- Unidade "M€" de jogo, com duas casas decimais nos cálculos; **todos os valores são estimativas minhas** e a UI di-lo ("valores de jogo").
- `GAME_VERSION = 4`; gravações v3 deixam de carregar (aviso já existente).
- Níveis de treino: `basico` (custo 0, taxa ×0,7, `carry` 0,6), `normal` (custo 1,5, ×1, 0,5), `intensivo` (custo 3,5, ×1,4, 0,4). Valores de partida; afinar na medição.
- Salário estimado de um ciclista = `0,1 + 2,4 × clamp((ovr − 55) / 44, 0, 1)²`, com `ovr` = maior atributo; salários da época = soma dos 20 do plantel, pagos à cabeça em `startSeason`.
- Orçamento inicial por posição `r` (1–10) na força da equipa (média do maior atributo dos 7 melhores): `24 − 1,6 × (r − 1)` (UAE 24, última 9,6).
- Prémios por prova ao jogador, por cada ciclista seu nas posições 1–10 (M€): 2,0 · 1,2 · 0,8 · 0,5 · 0,4 · 0,3 · 0,25 · 0,2 · 0,15 · 0,1.
- Objetivos (2 por época), com `k` = posição da equipa na força (1–10): classificação de equipas no top `min(10, k + 1)`; resultados: `k ≤ 2` → 2 vitórias, `k ≤ 5` → 1 vitória, senão 1 pódio (top 3) de um ciclista seu.
- Orçamento seguinte = orçamento atual × (1,15 | 1 | 0,85) para 2 | 1 | 0 objetivos cumpridos. Reputação (0–100, inicial 70): +10 | −5 | −20. Despedido se reputação ≤ 30 no fim da época.
- Reserva nunca negativa: se `reserva + orçamento − salários` for negativa, o défice é perdoado (reserva 0) e a UI avisa "o patrocinador cobriu o défice". `basico` está sempre disponível; os outros só se `reserva + orçamento − salários − custo ≥ 0`.
- Propostas: 3 equipas (excluindo a atual), escolhidas pela reputação do jogador: reputação ≥ 60 → as 3 mais fortes dentre as outras que ainda fiquem abaixo da atual; ≥ 40 → posições intermédias; senão as mais fracas; **sempre pelo menos uma abaixo da atual na força**. Ao aceitar: `playerTeamId` muda, reputação 50, orçamento da nova equipa pela tabela, reserva 0, `preseason = true`.
- Sem alterar `src/engine.js`, `src/ai.js`, `src/lineup.js`. Commits só quando o utilizador autorizar; ramo `financas-e-patrocinador` cortado de `treino-e-evolucao`. Trailer `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`; identidade `git -c user.name="Emanuel Teixeira" -c user.email="imateixeira23054@gmail.com"`. **Os passos "Commit" só se executam depois de autorização.**
- Node: `export PATH="$HOME/.local/bin:$HOME/.local/share/node/bin:$PATH"`; `cd` para `app-ciclismo`; Jest completo no fundo (≈ 3 min).

## Foco de revisão

1. Reserva nunca negativa; nível de treino inacessível é rejeitado sem mudar o jogo; `basico` sempre possível.
2. Despedimento: 3 propostas distintas, pelo menos uma mais fraca; aceitar uma equipa que não foi proposta é ignorado; depois de aceitar o jogo continua (plantel, convocatória, treino) com `playerTeamId` novo.
3. Equipa mais fraca (posição 10): objetivos e orçamento válidos; objetivo de pódio avaliável.
4. Antes de `startSeason` não se pode largar uma prova (a UI vai primeiro à pré-época) e `startSeason` repetido na mesma época é ignorado.
5. Gravação v3/corrompida não carrega; jogo novo traz `finance` completo.

---

### Tarefa 1: Regras financeiras (puro)

**Ficheiros:**
- Criar: `src/finance.js`
- Teste: `tests/finance.test.js`

**Interfaces:**
- Consome: `Rider` (`attrs`), `standings` não (recebe dados já calculados).
- Produz `TRAINING_LEVELS: Record<'basico'|'normal'|'intensivo', {label: string, cost: number, rate: number, carry: number}>`.
- Produz `salaryOf(rider): number`, `payroll(riders): number` (soma, 2 casas).
- Produz `teamStrength(riders): number` (média do maior atributo dos 7 melhores) e `strengthRanks(teams, riders): Record<teamId, 1..10>` (1 = mais forte; desempate por id).
- Produz `budgetForRank(r: number): number`.
- Produz `prizeFor(position: number): number` (0 fora do top 10).
- Produz `makeObjectives(k: number): [{id: 'top', n: number, text: string}, {id: 'wins'|'podium', n: number, text: string}]`.
- Produz `evaluateObjectives(objectives, ctx: {teamRank: number, wins: number, podiums: number}): {met: boolean[], count: 0|1|2}`.
- Produz `nextBudget(budget, count): number`, `nextReputation(rep, count): number`, `isDismissed(rep): boolean`.
- Produz `affordableLevels(available: number): ('basico'|'normal'|'intensivo')[]` onde `available = reserva + orçamento − salários`.
- Produz `coachOffers(teams, riders, currentTeamId, reputation): {teamId, name, rank, budget}[]` (3, conforme as restrições globais).

- [ ] **Passo 1: Escrever os testes que falham.** `salaryOf` cresce com o nível e fica em [0,1; 2,5]; `payroll` da UAE (de `buildRiders`) fica entre 6 e 18 e é maior que a da pior equipa; `strengthRanks` dá 1 à UAE e é uma permutação de 1..10; `budgetForRank(1) === 24`, `(10) === 9.6`; `prizeFor(1) === 2`, `(10) === 0.1`, `(11) === 0`; `makeObjectives(1)` → top 2 e 2 vitórias; `makeObjectives(3)` → top 4 e 1 vitória; `makeObjectives(8)` → top 9 e 1 pódio; `evaluateObjectives` cobre 0, 1 e 2 cumpridos; `nextBudget(24, 2) === 27.6`, `(24, 1) === 24`, `(24, 0) === 20.4`; `nextReputation(70, 2) === 80`, `(95, 2) === 100`, `(70, 1) === 65`, `(70, 0) === 50`, `(10, 0) === 0`; `isDismissed(30) === true`, `(31) === false`; `affordableLevels(0.5)` só `['basico']`, `(2)` inclui `normal`, `(10)` os três; `coachOffers` devolve 3 equipas distintas, nunca a atual, pelo menos uma com força inferior à atual, e determinístico; com reputação 20 todas são fracas.
- [ ] **Passo 2: Correr e ver falhar** — `npx jest tests/finance.test.js` — Esperado: FAIL.
- [ ] **Passo 3: Implementar `src/finance.js`.**
- [ ] **Passo 4: Correr** — Esperado: PASS.
- [ ] **Passo 5: Commit** (só com autorização): `git add src/finance.js tests/finance.test.js && git commit -m "finanças: salários, orçamento, prémios, objetivos, reputação e propostas"`.

---

### Tarefa 2: Finanças no jogo (v4)

**Ficheiros:**
- Modificar: `src/game.js`, `src/progression.js` (parâmetro de taxa), `src/ui/storage.js` não
- Teste: `tests/game.test.js`, `tests/progression.test.js` (acrescentar), `tests/storage.test.js` (ajustar)

**Interfaces:**
- Consome: T1.
- Modifica `trainRider(rider, season, raced, mult = 1)`: a taxa é multiplicada por `mult`.
- Modifica `startGame(seed)`: `version: 4`, `finance: {budget, reserve: 0, level: 'normal', reputation: 70, objectives, preseason: true, dismissed: false, offers: [], deficitCovered: false, wins: 0, podiums: 0, seasonPrize: 0, lastSeason: null}` com `budget = budgetForRank(rank da equipa do jogador)` e `objectives = makeObjectives(rank)`.
- Produz `startSeason(game, level): Game` — só se `finance.preseason`, `level` ∈ níveis e `level` ∈ `affordableLevels(reserve + budget − payroll)`; devolve o mesmo `game` caso contrário. Efeito: `reserve = max(0, reserve + budget − payroll − cost)`, `deficitCovered` se houve défice perdoado, `level`, `preseason = false`, `wins = podiums = seasonPrize = 0`.
- Produz `availableBudget(game): number` (= `reserve + budget − payroll(plantel do jogador)`).
- Modifica `finishRace`: bloqueia (devolve o mesmo `game`) se `finance.preseason` for verdadeiro; recuperação da fadiga da equipa do jogador usa `TRAINING_LEVELS[level].carry` (as outras `FATIGUE.carry`); `trainRider` da equipa do jogador usa `rate` do nível; prémios do jogador somados à `reserve` e a `finance.seasonPrize`; `wins`/`podiums` da época atualizados; `result.prize` regista o total da prova.
- Modifica `newSeason(game)`: antes de avançar, avalia objetivos (`teamRank` pela `standings`, `wins`, `podiums`), calcula `count`, nova reputação, novo orçamento, `lastSeason = {count, met, reputationBefore, reputationAfter, budgetBefore, budgetAfter, prize}`; `preseason = true`; novos `objectives` para a época nova (`makeObjectives` pela força atual); se `isDismissed`, `dismissed = true` e `offers = coachOffers(...)`.
- Produz `acceptOffer(game, teamId): Game` — só com `finance.dismissed` e `teamId` entre as propostas; efeitos nas restrições globais; caso contrário devolve o mesmo `game`.

- [ ] **Passo 1: Escrever os testes que falham.** `startGame(1).finance`: orçamento 24, nível `normal`, reputação 70, `preseason` verdadeiro, objetivos top 2/2 vitórias; `finishRace` antes de `startSeason` devolve o mesmo jogo; `startSeason(g, 'intensivo')` com orçamento suficiente → `reserve` = `budget − payroll − 3,5`, `preseason` falso, `level` correto; `startSeason` de nível inacessível ou repetido devolve o mesmo jogo; reserva nunca negativa (forçar `budget = 1` e comparar `reserve === 0` com `deficitCovered`); `finishRace` soma prémios (a `reserve` sobe ≥ `prizeFor` do melhor colocado do jogador) e `result.prize` bate; o nível `intensivo` dá menos fadiga média à UAE do que `basico` após a mesma prova (`playRace` igual); `trainRider` com `mult` 1,4 sobe mais do que com 0,7 (em `progression.test.js`); `newSeason` após 8 provas: objetivos cumpridos refletidos em `lastSeason`, reputação e orçamento corretos para 2/1/0 (forçar `finance.wins` e posição por manipulação do estado); com reputação 50 e 0 objetivos → reputação 30 → `dismissed` e 3 `offers`; `acceptOffer` muda `playerTeamId`, reputação 50, `dismissed` falso, `offers` vazio, `preseason` verdadeiro, e ignora ids não propostos; depois do `acceptOffer` `raceField`/`playerSuggestion` funcionam para a equipa nova; `storage.test.js` continua verde com a versão 4.
- [ ] **Passo 2: Correr e ver falhar** — `npx jest tests/game.test.js tests/progression.test.js tests/storage.test.js` — Esperado: FAIL.
- [ ] **Passo 3: Implementar** as mudanças de `game.js` e `progression.js`.
- [ ] **Passo 4: Suite inteira no fundo** — corrigir testes antigos que chamam `finishRace`/`playRace` sem `startSeason` (o helper `playRace` e `simEpocas` passam a chamar `startSeason(game, 'normal')` primeiro quando `finance.preseason`) — Esperado: PASS.
- [ ] **Passo 5: Commit** (só com autorização): `git commit -m "orçamento, prémios, objetivos, reputação e despedimento no jogo (v4)"`.

---

### Tarefa 3: Ecrãs

**Ficheiros:**
- Criar: `src/ui/PreseasonScreen.js`, `src/ui/OffersScreen.js`
- Modificar: `src/ui/viewmodel.js`, `src/ui/DashboardScreen.js`, `src/ui/SeasonEndScreen.js`, `App.js`
- Teste: `tests/viewmodel.test.js` (acrescentar)

**Interfaces:**
- Consome: T1, T2.
- Produz `preseasonModel(game): {season, budget, reserve, payroll, available, objectives: {text}[], levels: {id, label, cost, rate, carry, affordable: boolean, remaining: number}[], selected: string, reputation: number, deficitCovered: boolean}`.
- Produz `offersModel(game): {reputation, offers: {teamId, name, rank, budget, note: string}[]}`.
- `dashboardModel(...).finance: {budget, reserve, reputation, objectives: {text, progress: string}[]}` (progresso: posição atual na classificação, vitórias e pódios).
- `seasonEndModel(...).finance: {objectives: {text, met: boolean}[], count, reputationBefore, reputationAfter, budgetNext, dismissed: boolean}` calculado por uma função pura `previewSeasonEnd(game)` em `src/game.js` (mesma lógica que `newSeason`, sem mudar o jogo) para o ecrã mostrar o balanço antes de carregar em "Nova época".
- Fluxo em `App.js`: Novo jogo e "Nova época" → se `finance.preseason` → ecrã `preseason` ("Começar época" chama `startSeason`) → dashboard; fim de época → "Nova época" → se `finance.dismissed` → ecrã `offers` → `acceptOffer` → `preseason`; Android back do `preseason` volta ao menu.

- [ ] **Passo 1: Escrever os testes que falham.** `preseasonModel(startGame(1))`: 3 níveis, `normal` selecionado, todos acessíveis na UAE, `available = budget − payroll`; com orçamento forçado a 1, só `basico` acessível; `offersModel` de um jogo despedido: 3 propostas; `dashboardModel.finance` tem 2 objetivos e reputação; `seasonEndModel.finance` de um jogo após 8 provas tem `count` coerente com `previewSeasonEnd` e `newSeason` (mesma reputação nova).
- [ ] **Passo 2: Correr e ver falhar** — `npx jest tests/viewmodel.test.js` — Esperado: FAIL.
- [ ] **Passo 3: Implementar modelos e `previewSeasonEnd`.**
- [ ] **Passo 4: Implementar os ecrãs** (mesmo tema que `LineupScreen`/`PlantelScreen`; `PreseasonScreen`: orçamento, salários, três botões de nível com custo e efeito, reserva prevista, objetivos, "Começar época"; `OffersScreen`: 3 equipas com força, orçamento e uma nota ("equipa mais fraca"/"equipa mais forte"), tocar escolhe; alvos ≥ 44 px) e ligar `App.js`, `DashboardScreen` (linha de orçamento/reserva/reputação e objetivos com progresso) e `SeasonEndScreen` (objetivos cumpridos, reputação, orçamento seguinte e aviso de despedimento).
- [ ] **Passo 5: Verificar** — suite inteira no fundo, Esperado: PASS; `npx expo export --platform android` sem erros.
- [ ] **Passo 6: Commit** (só com autorização): `git commit -m "ecrãs de pré-época, propostas e finanças no painel"`.

---

### Tarefa 4: Medição, documentação e verificação final

**Ficheiros:**
- Modificar: `tests/helpers/simEpocas.js` (usa `startSeason` e devolve reservas e reputação), `tests/evolucao.test.js` se necessário
- Criar: `tests/financas.test.js`
- Modificar (se a medição o exigir): constantes em `src/finance.js`
- Modificar: `docs/2026-12-23-gestao-ciclismo-design.md` ("Estado atual")

- [ ] **Passo 1: Escrever `tests/financas.test.js`:** 6 épocas em automático e nível `normal` com a UAE: a reserva nunca é negativa; a reputação fica em [0, 100]; a UAE cumpre pelo menos 1 objetivo em 5 das 6 épocas (objetivos nem triviais nem impossíveis); uma equipa fraca (aceitar proposta forçada para a posição 10) consegue pagar `normal` em pelo menos metade das épocas e `basico` sempre.
- [ ] **Passo 2: Correr** (fundo) e registar os números reais (reserva, reputação, objetivos cumpridos). Se falhar, ajustar salários, orçamentos ou custos de treino (não o motor) e repetir; cada ajuste fica como ruling.
- [ ] **Passo 3: Atualizar a documentação** ("Estado atual": passo 3 feito, regras, valores estimados, o que fica para o 4).
- [ ] **Passo 4: Suite inteira no fundo + `npx expo export --platform android`** — Esperado: tudo PASS, sem erros.
- [ ] **Passo 5: Verificação no browser a 375 px** (painel visível, `window.confirm = () => true`): Novo jogo → pré-época (escolher nível, "Começar época") → painel com finanças → jogar uma prova → fim de época (forçar via estado) → objetivos e reputação → cenário de despedimento (forçar reputação 30) → propostas → escolher → pré-época da equipa nova; sem scroll horizontal. Repor o viewport a `desktop`.
- [ ] **Passo 6: Commit** (só com autorização): `git commit -m "equilíbrio das finanças e documentação do passo 3"`.

---

## Auto-revisão

- Cobertura da spec: orçamento, salários, prémios (T1, T2), decisão pré-época e efeitos (T1, T2, T3), objetivos e avaliação (T1, T2), reputação e despedimento (T1, T2), propostas e mudança de equipa (T1, T2, T3), ecrãs Painel/Pré-época/Fim de época/Propostas (T3), gravação v4 (T2), calibração (T4). Sem lacunas.
- Nomes consistentes entre tarefas: `salaryOf`, `payroll`, `strengthRanks`, `budgetForRank`, `prizeFor`, `makeObjectives`, `evaluateObjectives`, `nextBudget`, `nextReputation`, `isDismissed`, `affordableLevels`, `coachOffers`, `startSeason`, `availableBudget`, `acceptOffer`, `previewSeasonEnd`, `preseasonModel`, `offersModel`.
