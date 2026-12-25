# Treino e evolução (passo 2b) — plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: usar superpowers:executing-plans (ou subagent-driven-development) para implementar este plano tarefa a tarefa. Os passos usam caixas `- [ ]`.

**Objetivo:** cada ciclista treina o atributo que o jogador escolher, evolui com idade e potencial, pode lesionar-se numa queda e reforma-se numa idade variável, sendo substituído por um jovem fictício.

**Arquitetura:** um módulo puro novo `src/progression.js` guarda toda a lógica (idade, potencial, treino por prova, envelhecimento, reforma, lesões, geração de jovens). `src/game.js` chama-o em `startGame`, `finishRace` e `newSeason`; `src/lineup.js` passa a ignorar lesionados. A UI ganha o ecrã `PlantelScreen` (foco de treino) e mostra ganhos, lesões e reformas. O motor (`src/engine.js`) não muda: as quedas são lidas do `state.log` (`kind: 'queda'`, `riderId`).

**Tecnologias:** JavaScript puro em `src/` (sem React, testável em Node/Jest), React Native + Expo na UI, `jest-expo`.

**Spec:** `docs/superpowers/specs/2026-12-25-treino-e-evolucao-design.md`

## Restrições globais

- Textos em português de Portugal; identificadores em inglês, textos de domínio em português.
- `GAME_VERSION = 3`; gravações de versão 2 deixam de carregar e o menu avisa (já acontece para outra versão).
- Atributos continuam inteiros entre 30 e 99; nunca passam do `potencial` do atributo.
- Idade na época `s` = `2026 + (s − 1) − born`.
- Declínio por idade só na "Nova época", só em `montanha`, `sprint`, `resistencia`: 30–33 anos −1 ponto por época com 50 % de probabilidade (determinística); ≥ 34 anos −1 por época garantido e −2 com 30 % de probabilidade. Bónus de crescimento: ≤ 23 anos ×1,5 na taxa de treino; 24–29 ×1; 30–33 ×0,4; ≥ 34 ×0,15.
- Treino: quem correu treina a metade; quem ficou de fora treina por inteiro; lesionado não treina. `taxa = BASE × fatorIdade × (margem/10 limitada a 1)`, com `BASE = 0,35` pontos por prova (a afinar na medição) e `margem = potencial[atributo] − atributo`.
- Lesão: por cada `queda` no log da prova, o caído lesiona-se com probabilidade `INJURY_CHANCE = 0,5`; duração 1 a 3 provas; lesão decresce 1 após cada prova e limpa-se na "Nova época".
- Reforma: idade de reforma por ciclista entre 35 e 40 (inclusivo), escondida, decidida em `startGame` (e à entrada de cada jovem) de forma determinística por semente+id. Sai na "Nova época" quem tem `idade ≥ reforma`.
- Jovem fictício: 19–21 anos, mesma equipa e mesma especialidade de quem sai, escalão 4, `potencial` médio-alto (margem de 8 a 12 pontos), nome gerado de listas fictícias, id `T{t}-N{época}-{k}`.
- Indicação de potencial ao jogador (só ciclistas < 25 anos da sua equipa): margem total `room` ≥ 8 "alto", 4–7 "médio", < 4 "baixo"; nunca o número.
- Sem alterar `src/engine.js`, `src/ai.js`. Commits só quando o utilizador autorizar; ramo novo `treino-e-evolucao` cortado de `plantel-e-convocatoria`. Trailer `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`; identidade `git -c user.name="Emanuel Teixeira" -c user.email="imateixeira23054@gmail.com"`. **Os passos "Commit" só se executam depois de autorização.**
- Node: `export PATH="$HOME/.local/bin:$HOME/.local/share/node/bin:$PATH"`; `cd` para `app-ciclismo`; Jest completo no fundo (≈ 2,5 min).

## Foco de revisão

1. Menos de 7 ciclistas disponíveis (demasiados lesionados): a sugestão completa com os menos lesionados em vez de rebentar; `raceField` continua a dar 7.
2. Atributo já no teto como foco: sem ganho, sem NaN, sem exceder 99 nem o potencial.
3. Reforma e jovens: ids e nomes únicos, `team.riderIds` consistente, nenhum ciclista reformado fica numa equipa nem na classificação futura; calendário e resultados antigos continuam a resolver nomes (os reformados ficam em `game.retired`).
4. Foco inválido (atributo inexistente, ciclista de outra equipa): ignorado sem mudar o jogo.
5. Gravação v2/corrompida: não carrega; o jogo novo traz todos os campos novos (`foco`, `frac`, `potencial`, `reforma`, `lesao`).

---

### Tarefa 1: Núcleo da progressão (puro)

**Ficheiros:**
- Criar: `src/progression.js`
- Teste: `tests/progression.test.js`

**Interfaces:**
- Consome: `Rider` com `attrs`, `type`, `born`; `mainAttr(type)` e `ATTRS` de `src/data/attributes.js`; `createRngState`, `nextFloat` de `src/rng.js`.
- Produz `ageOf(season: number, born: number): number`.
- Produz `initProgress(rider, seed: number): Rider` — devolve cópia com `foco: 'auto'`, `frac: {}` (frações acumuladas por atributo), `lesao: 0`, `potencial: {attr: number}` (`attrs[a] + room`, ≤ 99, com `room` determinístico por seed+id: ≤ 21 anos 8–12; 22–24 anos 4–7; 25–29 anos 0–3; ≥ 30 anos 0; idade calculada na época 1) e `reforma: number` (35–40).
- Produz `roomOf(rider): number` (= `max(potencial[a] − attrs[a])` sobre `ATTRS`) e `potentialLabel(rider): 'alto'|'médio'|'baixo'`.
- Produz `focusAttr(rider): string` (`mainAttr(type)` se `foco === 'auto'`, senão `foco`).
- Produz `trainRider(rider, season: number, raced: boolean): Rider` — aplica a taxa das constantes globais ao `focusAttr`; acumula em `frac`; sobe 1 ponto quando `frac ≥ 1`; nunca passa do `potencial`; lesionado (`lesao > 0`) não treina.
- Produz `ageRider(rider, season: number, seed: number): Rider` — declínio por idade da constante global (determinístico por seed+id+season), atributo mínimo 30.

- [ ] **Passo 1: Escrever os testes que falham.** `initProgress` é determinístico (mesma seed → igual; seed diferente → algum `reforma`/`potencial` diferente em 200 ciclistas); `reforma` sempre em [35, 40] e variado (≥ 4 valores distintos no plantel de 200); `potencial[a] ≥ attrs[a]` e ≤ 99; jovens (≤ 21) têm `room` maior em média que veteranos (≥ 30, `room === 0`). `trainRider`: um jovem de 20 anos com foco `montanha` sobe pelo menos 1 ponto em 8 provas sem correr; correr dá menos ganho que não correr (mesmo ponto de partida, comparar `attrs.montanha + frac.montanha` após 8 provas); veterano de 34 anos sobe menos que jovem; no teto (`potencial === attrs`) não muda nada nem produz NaN; lesionado não muda; `foco: 'auto'` treina o `mainAttr` do tipo. `ageRider`: aos 26 não altera; aos 34 baixa `resistencia` e não altera `classicas`; nunca abaixo de 30; determinístico. `potentialLabel` devolve os três valores conforme a margem.
- [ ] **Passo 2: Correr e ver falhar** — `npx jest tests/progression.test.js` — Esperado: FAIL.
- [ ] **Passo 3: Implementar `src/progression.js`** conforme as interfaces. Aleatoriedade só via `createRngState(hash(seed, id, ...))` (hash de string simples).
- [ ] **Passo 4: Correr** — Esperado: PASS.
- [ ] **Passo 5: Commit** (só com autorização): `git add src/progression.js tests/progression.test.js && git commit -m "progressão: idade, potencial, treino e envelhecimento"`.

---

### Tarefa 2: Lesões, reforma, jovens e ligação ao jogo

**Ficheiros:**
- Criar: `src/data/rookies.js`
- Modificar: `src/progression.js`, `src/lineup.js`, `src/game.js`
- Teste: `tests/progression.test.js` (acrescentar), `tests/lineup.test.js` (acrescentar), `tests/game.test.js` (acrescentar/atualizar)

**Interfaces:**
- Consome: T1.
- Produz em `src/progression.js`:
  - `injuriesFromLog(log: {kind, riderId}[], seed: number): {riderId: string, races: 1|2|3}[]` — um por `queda`, com `INJURY_CHANCE`, sem repetir ciclista.
  - `makeRookie(team: {id}, type: string, season: number, k: number, seed: number): Rider` — conforme as constantes globais; `born` = `2026 + (season − 1) − idade`.
  - `retireAndReplace(game): {game, report: {retired: {id, name, teamId}[], rookies: {id, name, teamId}[]}}` — remove da lista de ciclistas e da equipa quem tem `idade ≥ reforma` na época `game.season` (antes de incrementar), acrescenta os reformados a `game.retired` (`{id, name, teamId, born, type}`), cria um jovem por reformado.
- Produz em `src/data/rookies.js`: `FIRST_NAMES`, `LAST_NAMES` (≥ 12 cada, fictícios), `rookieName(rng): string`.
- Modifica `startGame(seed)`: `version: 3`, cada ciclista passa por `initProgress(r, seed)`, `retired: []`.
- Modifica `finishRace(game, index, raceState)`: depois da fadiga: (1) decrementa `lesao` > 0 de todos; (2) aplica `injuriesFromLog(raceState.log, raceSeed(game, index))` (só a ciclistas que correram); (3) `trainRider(r, season, raced)` a todos, com `raced` = presente em `raceState.riders`; (4) grava em `result.progress = {gains: {riderId, attr, from, to}[], injuries: {riderId, races}[]}` só o que mudou (ganhos de ponto inteiro e novas lesões).
- Modifica `newSeason(game)`: `ageRider` a todos, depois `retireAndReplace`, `lesao = 0` para todos, `fadiga = 0`, e `game.report = {retired, rookies}` (substitui o relatório anterior).
- Modifica `lineup.js`: `isAvailable(rider): boolean` (`lesao` ausente ou 0); `suggestLineup` usa só disponíveis e, se houver menos de 7, completa com os de menor `lesao`; `validLineup` rejeita lesionados (`lesao > 0`).
- Exporta `injuredIds(game)` não necessário.

- [ ] **Passo 1: Escrever os testes que falham.** `injuriesFromLog`: log sem quedas → `[]`; 20 quedas de 20 ciclistas distintos → entre 5 e 15 lesões, duração em {1,2,3}, determinístico, sem repetidos. `makeRookie`: idade 19–21, `type` pedido, escalão baixo (principal ≤ 66), `room` entre 8 e 12, id no formato `T3-N2-0`. `retireAndReplace`: forçar `reforma = 35` num ciclista de 37 anos → sai, entra um jovem na mesma equipa e do mesmo tipo, `team.riderIds` com 20 elementos únicos, `game.retired` tem o reformado, `report` correto. `lineup`: lesionado fora da sugestão; com 15 lesionados a sugestão devolve 7 válidos (completa com lesionados de menor `lesao`) — nesse caso `validLineup` pode ser falso para a sugestão, por isso `raceField` não pode rebentar (testar via `raceField` com `playerLineup` inválida). `game`: `startGame(1)` tem `version 3`, todos com `foco`, `frac`, `potencial`, `reforma`, `lesao`; `finishRace` com raceState sintético contendo um `queda` de um ciclista que correu e `random` forçado (usar uma seed onde a lesão ocorra, ou chamar com 40 quedas) devolve `result.progress.injuries` e o ciclista fica com `lesao ≥ 1` e deixa de aparecer em `playerSuggestion` se for da UAE; jovem com foco sobe de atributo após algumas `finishRace`; `newSeason` limpa lesões, envelhece, devolve `report`, mantém 20 por equipa e ids únicos; calendário e resultados antigos continuam a resolver nomes (`standings` não rebenta e inclui reformados com pontos, por isso `standings` passa a olhar também para `game.retired`).
- [ ] **Passo 2: Correr e ver falhar** — `npx jest tests/progression.test.js tests/lineup.test.js tests/game.test.js` — Esperado: FAIL.
- [ ] **Passo 3: Implementar** (`rookies.js`, as funções acima, `GAME_VERSION = 3`, ajustar `standings` para incluir `game.retired`, ajustar `tests/storage.test.js` se algum teste fixar a versão).
- [ ] **Passo 4: Correr a suite inteira no fundo** — Esperado: PASS (corrigir testes antigos afetados, p. ex. ids fixos).
- [ ] **Passo 5: Commit** (só com autorização): `git commit -m "lesões, reforma, jovens e treino ligados ao jogo (v3)"`.

---

### Tarefa 3: Ecrã Plantel e restantes ecrãs

**Ficheiros:**
- Criar: `src/ui/PlantelScreen.js`
- Modificar: `src/ui/viewmodel.js`, `src/ui/DashboardScreen.js`, `src/ui/LineupScreen.js`, `src/ui/ResultScreen.js`, `src/ui/SeasonEndScreen.js`, `App.js`
- Teste: `tests/viewmodel.test.js` (acrescentar)

**Interfaces:**
- Consome: T1, T2; `ATTRS`, `SPECIALTY`, `TYPES`.
- Produz `rosterModel(game): {groups: [{type, label, riders: [{id, name, age, type, attrs, focus: string, focusLabel: string, auto: boolean, potential: 'alto'|'médio'|'baixo'|null, injured: number}]}]}` — plantel do jogador por especialidade; `potential` só com idade < 25.
- Produz `setFocus(game, riderId, focus: string): Game` (puro, devolve um jogo novo): aceita `'auto'` ou um atributo de `ATTRS` e só ciclistas da equipa do jogador; caso contrário devolve o mesmo `game`.
- Produz `allAuto(game): Game` (todos os do jogador a `'auto'`).
- `lineupModel` passa a incluir por ciclista `injured: number` e `selectable: boolean`; `toggleSelection`/`setLeader` ignoram ids de lesionados — recebem um terceiro argumento opcional `blocked: Set<string>`; `App.js` passa os lesionados.
- `resultModel(...).progress: {gains: {name, attrLabel, from, to}[], injuries: {name, races}[]}` só da equipa do jogador.
- `seasonEndModel(...).report: {retired: {name, teamName}[], rookies: {name, teamName, typeLabel}[]}`, só com os da equipa do jogador em destaque (`mine`) mais um contador `othersRetired: number`.
- `dashboardModel(...).hasInjured: number` (lesionados no plantel do jogador).
- Navegação em `App.js`: Painel → botão "Plantel" → `plantel` → voltar ao painel; Android back do plantel volta ao painel.

- [ ] **Passo 1: Escrever os testes que falham.** `rosterModel`: 20 ciclistas em 5 grupos, `auto` verdadeiro no início, `potential` presente só para < 25 anos; `setFocus` muda o foco de um da UAE, ignora ciclista de outra equipa e foco inválido (devolve o mesmo objeto), não muta o original; `allAuto` repõe; `lineupModel` marca `selectable: false` para lesionado e `toggleSelection` com `blocked` ignora; `resultModel` do jogo após `finishRace` (com `playRace`) traz `progress` com `gains`/`injuries` só de T0; `seasonEndModel` após `newSeason` traz `report`.
- [ ] **Passo 2: Correr e ver falhar** — `npx jest tests/viewmodel.test.js` — Esperado: FAIL.
- [ ] **Passo 3: Implementar os modelos** em `viewmodel.js`.
- [ ] **Passo 4: Implementar `PlantelScreen.js`** (lista por especialidade; cada linha: nome, idade, os 6 atributos em mini-linha, foco atual; tocar abre uma folha com os 6 atributos + "Automático"; botão "Tudo automático"; lesionado com a etiqueta "Lesionado (n provas)"; alvos ≥ 44 px, mesmo tema que `LineupScreen`). Ligar ao `App.js`, `DashboardScreen` (botão secundário "Plantel" e aviso "n lesionados" se houver), `LineupScreen` (lesionados desativados com etiqueta), `ResultScreen` (secção "Evolução" e "Lesões"), `SeasonEndScreen` (secção "Reformas e novos jovens").
- [ ] **Passo 5: Verificar** — suite inteira no fundo, Esperado: PASS; `npx expo export --platform android` sem erros.
- [ ] **Passo 6: Commit** (só com autorização): `git commit -m "ecrã Plantel e evolução/lesões/reformas nos resultados"`.

---

### Tarefa 4: Medição de várias épocas, ajuste e verificação final

**Ficheiros:**
- Criar: `tests/evolucao.test.js`, `tests/helpers/simEpocas.js`
- Modificar (se a medição exigir): constantes em `src/progression.js`
- Modificar: `docs/2026-12-23-gestao-ciclismo-design.md` (secção "Estado atual")

**Interfaces:**
- Produz `simEpocas(seed, n): {estrelas: number[], medias: number[], reformas: number[], lesoes: number[]}` — corre `n` épocas só com `finishRace` e um `raceState` sintético (todos os escolhidos a correr, `spent` ≈ 100, quedas ao acaso a ritmo do motor), sem simular corridas, devolvendo por época: média da melhor `max(attrs)` dos 7 melhores da UAE, média de atributo principal de todo o jogo, nº de reformas e nº de lesões por época.

- [ ] **Passo 1: Escrever `tests/evolucao.test.js` (e o helper):** em 10 épocas a média global de atributos varia no máximo ±6 pontos em relação à época 1 (o jogo não incha nem colapsa); a UAE perde no máximo 12 pontos na média dos seus 7 melhores e nenhuma equipa fica com menos de 20 ciclistas; reformas por época entre 2 e 40 no jogo todo; lesões por época: entre 0,3 e 1,2 por prova no pelotão total (alvo do spec).
- [ ] **Passo 2: Correr** (fundo) e registar os números reais. Se falhar, ajustar `BASE`, declínio ou `INJURY_CHANCE` (não o motor) e repetir; cada ajuste fica como ruling no ledger.
- [ ] **Passo 3: Atualizar a documentação** ("Estado atual": passo 2b feito, regras, estimativas, o que ficou para o 3).
- [ ] **Passo 4: Suite inteira no fundo + `npx expo export --platform android`** — Esperado: tudo PASS, sem erros.
- [ ] **Passo 5: Verificação no browser a 375 px** (painel visível, `window.confirm = () => true`): Novo jogo → Plantel → mudar o foco de um jovem → voltar → Ver prova → Convocatória (lesionado desativado, se houver) → jogar a corrida → resultado com "Evolução" → época inteira → Nova época com "Reformas e novos jovens"; sem scroll horizontal. Repor o viewport a `desktop`.
- [ ] **Passo 6: Commit** (só com autorização): `git commit -m "equilíbrio da evolução em várias épocas e documentação do passo 2b"`.

---

## Auto-revisão

- Cobertura da spec: foco por ciclista e automático (T1, T3), rivais em automático (T1 `focusAttr`, T2), ganhos por prova e idade (T1, T2), potencial escondido com indicação larga (T1, T3), lesões (T2, T3), reforma variável e jovens (T2, T3), gravação v3 (T2), ecrãs Plantel, convocatória, resultado e nova época (T3), medição (T4). Sem lacunas.
- Nomes consistentes entre tarefas: `initProgress`, `trainRider`, `ageRider`, `focusAttr`, `potentialLabel`, `injuriesFromLog`, `makeRookie`, `retireAndReplace`, `isAvailable`, `rosterModel`, `setFocus`, `allAuto`, `simEpocas`.
