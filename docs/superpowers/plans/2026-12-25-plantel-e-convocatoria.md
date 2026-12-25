# Plantel e convocatória (passo 2a) — plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: usar superpowers:executing-plans (ou subagent-driven-development) para implementar este plano tarefa a tarefa. Os passos usam caixas `- [ ]`.

**Objetivo:** dar a cada uma das 10 equipas reais de 2026 um plantel de 20 ciclistas com especialidade, e deixar o jogador (UAE Team Emirates) convocar 7 e marcar o líder antes de cada prova.

**Arquitetura:** o motor (`src/engine.js`) não muda: continua a receber `{teams, riders}` com 7 ciclistas por equipa e `role` (`lider`/`sprinter`/`gregario`). Um módulo novo `src/lineup.js` escolhe os 7 de cada equipa para uma prova e atribui os papéis; `raceField(game, index, playerLineup)` monta o campo da prova a partir do plantel de 20. Os dados reais ficam em `src/data/teams2026.js` e os atributos são derivados por regra (`src/data/attributes.js`) com ajustes manuais para as estrelas. O ecrã novo `LineupScreen` fica entre o resumo e a corrida.

**Tecnologias:** JavaScript puro em `src/` (sem React, testável em Node/Jest), React Native + Expo na UI, `jest-expo`.

**Spec:** `docs/superpowers/specs/2026-12-25-plantel-e-convocatoria-design.md`

## Restrições globais

- Tudo o que o utilizador vê está em português de Portugal. Identificadores de código em inglês, textos de domínio em português.
- Equipas com ids `T0`…`T9`; **`T0` = UAE Team Emirates** (equipa do jogador, `PLAYER_TEAM_ID`/`PLAYER_TEAM` mantêm-se `'T0'`). Ciclistas com ids `T{t}-R{n}`, n de 0 a 19. Assim os testes e o código que usam `'T0'` não mudam.
- Equipas: UAE Team Emirates (T0), Visma | Lease a Bike, Soudal Quick-Step, Lidl-Trek, INEOS Grenadiers, Alpecin-Premier Tech, Red Bull-BORA-hansgrohe, Decathlon AG2R La Mondiale, Movistar, EF Education-EasyPost.
- 20 ciclistas por equipa; especialidades: `trepador`, `sprinter`, `clássico`, `rolador`, `gregário` (valores em código: `trep`, `sprint`, `clas`, `rol`, `greg`).
- Atributos (`montanha`, `contrarrelogio`, `sprint`, `classicas`, `resistencia`, `descida`) entre 30 e 99. Os atributos são **estimativas** e o ficheiro de dados di-lo num comentário no topo; anos de nascimento e especialidades vêm dos relatórios dos subagentes (não verificados), também assinalados.
- `GAME_VERSION = 2`; gravações de versão 1 deixam de carregar e o menu avisa.
- Convocatória: exatamente 7 ciclistas distintos da própria equipa, um deles líder. "Largar" só ativo com 7 e um líder.
- Recuperação (`FATIGUE`) inalterada: quem não corre tem desgaste 0.
- Sem alterar `src/engine.js`, `src/ai.js`, nem `generateField` (continuam a servir os testes de equilíbrio sintéticos).
- Jest: correr no fundo e ler o fim do log. Node em `~/.local/share/node/bin` (`export PATH="$HOME/.local/bin:$HOME/.local/share/node/bin:$PATH"`); sempre `cd` para `app-ciclismo` primeiro.
- Commits só quando o utilizador disser; trabalho num ramo novo cortado de `motor-realista` (`plantel-e-convocatoria`). Trailer `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`; identidade por commit `git -c user.name="Emanuel Teixeira" -c user.email="imateixeira23054@gmail.com"`. **Os passos "Commit" abaixo só se executam depois de o utilizador autorizar**; até lá o trabalho fica no ramo, sem commit.

## Foco de revisão

1. Convocatória inválida (menos de 7, repetidos, ciclista de outra equipa, líder fora dos 7): `raceField` recorre à sugestão automática em vez de rebentar.
2. Equipa com plantel muito cansado ou sem nenhum sprinter de especialidade: ainda se formam 7 e há sprinter (melhor sprint entre os outros) e líder.
3. Gravação antiga (versão 1) ou corrompida: o menu não rebenta e avisa que é preciso "Novo jogo".
4. Mudar de prova/época: a fadiga dos que não correram baixa; a convocatória sugerida roda os cansados.
5. Classificação com 200 ciclistas: desempates estáveis e ninguém sem nome; o painel mostra só o top 5.

---

### Tarefa 1: Dados dos plantéis e atributos por regra

**Ficheiros:**
- Criar: `src/data/attributes.js`, `src/data/teams2026.js`
- Teste: `tests/teams2026.test.js`, `tests/attributes.test.js`

**Interfaces:**
- Produz `deriveAttrs(type: 'trep'|'sprint'|'clas'|'rol'|'greg', tier: 1|2|3|4): {montanha, contrarrelogio, sprint, classicas, resistencia, descida}` (inteiros 30–99, determinístico; o atributo principal da especialidade cresce com o escalão: tier 1 ≈ 88–95, 2 ≈ 80–87, 3 ≈ 70–79, 4 ≈ 55–69).
- Produz `TEAMS2026: {id, name}[]` (10, ordem fixa, T0 = UAE) e `buildRiders(): Rider[]` com `Rider = {id, teamId, name, nat, born, type, attrs}` (200 ciclistas), `ATTR_OVERRIDES: Record<name, Partial<attrs>>` para ~25 estrelas (Pogačar, Vingegaard, Evenepoel, van der Poel, van Aert, Roglič, Philipsen, Milan, Ganna, Pedersen, Almeida, etc.).
- `SPECIALTY: Record<type, string>` com os nomes em português ("trepador", "sprinter", "clássico", "rolador", "gregário") para a UI.

- [ ] **Passo 1: Escrever os testes que falham.** `tests/attributes.test.js`: `deriveAttrs` é determinístico; todos os valores em [30, 99]; para cada tipo o atributo principal é o maior (trep→`montanha`, sprint→`sprint`, clas→`classicas`, rol→`contrarrelogio`, greg→`resistencia`); tier 1 > tier 4 no atributo principal. `tests/teams2026.test.js`: 10 equipas, `TEAMS2026[0].name === 'UAE Team Emirates'`; `buildRiders()` devolve 200, 20 por equipa, ids únicos `T{t}-R{n}`; cada equipa tem ≥ 2 trepadores, ≥ 1 sprinter, ≥ 2 clássicos e ≥ 8 entre rolador/gregário; atributos de todos em [30, 99]; Pogačar em T0 com `montanha ≥ 95`; nenhum nome repetido.
- [ ] **Passo 2: Correr e ver falhar** — `npx jest tests/attributes.test.js tests/teams2026.test.js` — Esperado: FAIL (módulos não existem).
- [ ] **Passo 3: Implementar `src/data/attributes.js`** (`deriveAttrs`, perfis por tipo: principal conforme o escalão, secundários como fração do principal, `resistencia` alta em clássicos/gregários, `sprint` baixo em trepadores/roladores; `ATTR_OVERRIDES` fica em `teams2026.js`).
- [ ] **Passo 4: Compor `src/data/teams2026.js`:** escolher 20 por equipa a partir de `/private/tmp/claude-502/s/558828845579/scratchpad/plantéis/*.txt` (manter estrelas, equilibrar tipos, largar os mais novos/menos conhecidos; escalão 1 para estrelas, 2 para líderes secundários, 3 para bons gregários, 4 para o resto). Comentário no topo a marcar atributos como estimativas e anos/tipos como não verificados. Aplicar `ATTR_OVERRIDES` às estrelas.
- [ ] **Passo 5: Correr os testes** — Esperado: PASS. Ajustar a composição se a regra de distribuição de tipos falhar.
- [ ] **Passo 6: Commit** (só com autorização): `git add src/data tests/teams2026.test.js tests/attributes.test.js && git commit -m "dados dos plantéis reais de 2026"`.

---

### Tarefa 2: Convocatória (lógica pura)

**Ficheiros:**
- Criar: `src/lineup.js`
- Teste: `tests/lineup.test.js`

**Interfaces:**
- Consome: `Rider` da Tarefa 1 com `forma`, `fadiga`; `Course` de `src/courses2026.js` (`segments[{type,km}]`, `totalKm`).
- Produz `LINEUP_SIZE = 7`.
- Produz `raceScore(rider, course): number` — corrida de pavé (≥ 8 % do percurso em `pave`): `classicas + resistencia`; com subidas (≥ 1 segmento `subida` e não pavé): `montanha + classicas`; resto: `sprint + resistencia`; mais `(forma − 70) × 0.2 − fadiga × 0.3`.
- Produz `suggestLineup(riders: Rider[], course): {riderIds: string[7], leaderId: string}` — líder = maior `raceScore`; restantes 6 pelos maiores `raceScore`, garantindo que o melhor `sprint` entre os restantes só é forçado a entrar se a prova for de final de sprint (percurso plano); desempate por id.
- Produz `validLineup(riders: Rider[], lineup): boolean` (7 ids distintos, todos do mesmo `teamId` e presentes em `riders`, `leaderId` entre eles).
- Produz `assignRoles(riders: Rider[], lineup): (Rider & {role})[]` — líder `lider`; entre os outros 6, o de maior `attrs.sprint` `sprinter`; os restantes `gregario`.

- [ ] **Passo 1: Escrever os testes que falham.** `suggestLineup` devolve 7 distintos, líder dentro; em Roubaix (`courseById('paris-roubaix')`) o líder tem maior `classicas+resistencia` da equipa; em Liège o líder tem maior `montanha+classicas`; um ciclista com `fadiga: 80` sai da sugestão quando há alternativa de nível semelhante; `validLineup` rejeita 6 ids, repetidos, id de outra equipa, líder fora dos 7; `assignRoles` dá exatamente 1 `lider`, 1 `sprinter` (o de maior sprint entre os outros 6) e 5 `gregario`; equipa sem nenhum `sprint` de especialidade ainda recebe sprinter. Testar com `buildRiders()` filtrado por `T0` e por outra equipa.
- [ ] **Passo 2: Correr e ver falhar** — `npx jest tests/lineup.test.js` — Esperado: FAIL.
- [ ] **Passo 3: Implementar `src/lineup.js`** conforme as interfaces acima.
- [ ] **Passo 4: Correr** — Esperado: PASS.
- [ ] **Passo 5: Commit** (só com autorização): `git add src/lineup.js tests/lineup.test.js && git commit -m "convocatória: sugestão, validação e papéis"`.

---

### Tarefa 3: Modelo do jogo com plantéis reais e `raceField`

**Ficheiros:**
- Modificar: `src/game.js`, `src/storage.js`, `src/ui/storage.js`, `src/ui/HomeScreen.js`, `App.js` (só o aviso do menu)
- Teste: `tests/game.test.js` (atualizar), `tests/storage.test.js` (atualizar), `tests/session.test.js`/outros que dependam de `startGame` (corrigir)

**Interfaces:**
- Consome: `TEAMS2026`, `buildRiders` (T1); `suggestLineup`, `validLineup`, `assignRoles` (T2).
- Modifica `startGame(seed)`: `version: 2`, `teams: [{id, name, riderIds: string[20]}]`, `riders` com os campos da T1 mais `forma: 70, fadiga: 0, moral: 50` e **sem `role`**.
- Modifica `raceField(game, index, playerLineup?)`: devolve `{teams: [{id, name, riderIds: string[7]}], riders: (Rider & {role})[]}` — para a equipa do jogador usa `playerLineup` se `validLineup` (senão `suggestLineup`); para as outras, `suggestLineup` com o percurso `index`.
- Produz `playerSuggestion(game, index): {riderIds, leaderId}` (sugestão da equipa do jogador).
- Produz em `src/storage.js` `loadStatus(): Promise<{game: Game|null, outdated: boolean}>` (`outdated` = há gravação válida em JSON mas de outra versão); `loadGame` mantém-se.
- `HomeScreen` recebe `outdated: boolean` e mostra "O jogo gravado é de uma versão antiga e não pode ser continuado. Começa um novo jogo." quando `true` e não há `summary`.

- [ ] **Passo 1: Escrever/atualizar os testes que falham.** `game.test.js`: `startGame(1)` → 200 ciclistas, 10 equipas, `version === 2`, `playerTeamId === 'T0'`, nenhum `role`, `teams[0].name === 'UAE Team Emirates'`, `teams[t].riderIds.length === 20`; `raceField(game, 0)` → 70 ciclistas, 7 por equipa, exatamente 1 `lider` por equipa; `raceField(game, 0, lineupInválida)` usa a sugestão; `raceField` com lineup válida do jogador devolve exatamente esses 7 e o líder escolhido; `finishRace` baixa a fadiga de quem ficou de fora (fadiga inicial 40 → 20 com spent 0) e sobe a de quem correu; `standings(game)` tem 200 ciclistas e nenhum nome em falta. `storage.test.js`: `loadStatus` com gravação de versão 1 → `{game: null, outdated: true}`; sem gravação → `{game: null, outdated: false}`; corrompida → `{game: null, outdated: false}`.
- [ ] **Passo 2: Correr e ver falhar** — `npx jest tests/game.test.js tests/storage.test.js` — Esperado: FAIL.
- [ ] **Passo 3: Implementar** as mudanças de `src/game.js` (`GAME_VERSION = 2`, `startGame`, `raceField`, `playerSuggestion`) e `src/storage.js`/`src/ui/storage.js`/`HomeScreen`/`App.js` (aviso). `src/field.js` e `generateField` ficam intactos.
- [ ] **Passo 4: Corrigir testes que dependiam de `startGame` antigo** (ex.: `tests/viewmodel.test.js` espera `'Aurora'` ausente — passa a esperar `'UAE Team Emirates'`; `session.test.js`/`revisao.test.js`/`inicio.test.js` se usarem `raceField(game)` passam a `raceField(game, 0)`). Correr a suite inteira no fundo — Esperado: PASS.
- [ ] **Passo 5: Commit** (só com autorização): `git commit -m "jogo com plantéis reais, convocatória no campo da prova e gravação v2"`.

---

### Tarefa 4: Ecrã de convocatória e fluxo

**Ficheiros:**
- Criar: `src/ui/LineupScreen.js`
- Modificar: `src/ui/viewmodel.js`, `src/ui/BriefingScreen.js` (texto do botão), `src/ui/RaceScreen.js`, `App.js`
- Teste: `tests/viewmodel.test.js`

**Interfaces:**
- Consome: `playerSuggestion`, `validLineup`, `raceField` (T3); `SPECIALTY` (T1).
- Produz `lineupModel(game, index, selection: {riderIds: string[], leaderId: string|null}): {raceName, size: 7, chosen: number, leaderId, canStart: boolean, groups: [{type, label, riders: [{id, name, born, nat, forma, fadiga, selected, leader}]}]}` — plantel da equipa do jogador agrupado por especialidade (ordem: trepador, sprinter, clássico, rolador, gregário), dentro de cada grupo por `raceScore` decrescente.
- Produz `toggleSelection(selection, riderId): selection` e `setLeader(selection, riderId): selection` (puras; selecionar o 8.º é ignorado; retirar o líder limpa `leaderId`; marcar líder seleciona-o se faltar espaço devolve o mesmo estado) em `src/ui/viewmodel.js`.
- `briefingModel(...).favourites` passa a usar os líderes que `suggestLineup` escolhe para as equipas rivais (3 melhores por `raceScore`).
- `RaceScreen` recebe `lineup` e chama `raceField(game, raceIndex, lineup)`.
- Fluxo em `App.js`: briefing "Largar" → botão "Convocatória" no briefing (texto: "Escolher equipa") → `lineup` → "Largar" → `race`. Voltar (Android): corrida → dashboard (com confirmação, como hoje), convocatória → briefing.

- [ ] **Passo 1: Escrever os testes que falham.** `tests/viewmodel.test.js`: `lineupModel` com a sugestão → `canStart === true`, 20 ciclistas em 5 grupos, 7 `selected`, 1 `leader`; com 6 escolhidos → `canStart === false`; `toggleSelection` ignora o 8.º e retira corretamente; retirar o líder limpa `leaderId`; `setLeader` num não-selecionado com 7 já escolhidos não altera; `briefingModel.favourites` tem 3 nomes de equipas diferentes da do jogador.
- [ ] **Passo 2: Correr e ver falhar** — `npx jest tests/viewmodel.test.js` — Esperado: FAIL.
- [ ] **Passo 3: Implementar** o modelo e as funções puras em `viewmodel.js`.
- [ ] **Passo 4: Implementar `LineupScreen.js`** (React Native): título com o nome da prova, contador "5/7 escolhidos" e "Líder: …", lista agrupada por especialidade com forma/fadiga (usar `Meter` de `kit.js`), tocar escolhe/retira, toque longo e botão pequeno "Líder" marcam o líder, botões "Sugestão" (secundário) e "Largar" (primário; desativado sem 7 e líder). Alvos de toque ≥ 44 px, um toque para largar com a sugestão (arranca já com a sugestão selecionada). Estilo consistente com `BriefingScreen.js`/`theme.js`; não alterar o aspeto do resto.
- [ ] **Passo 5: Ligar em `App.js` e `RaceScreen.js`;** atualizar `BackHandler`.
- [ ] **Passo 6: Verificar** — suite inteira no fundo, Esperado: PASS; `npx expo export --platform android` sem erros.
- [ ] **Passo 7: Commit** (só com autorização): `git commit -m "ecrã de convocatória e fluxo ver prova → convocatória → largar"`.

---

### Tarefa 5: Equilíbrio com o plantel real

**Ficheiros:**
- Criar: `tests/helpers/medidaReal.js`, `tests/balanceReal.test.js`
- Modificar (só se a medição o exigir): `src/data/attributes.js`/`teams2026.js` (atributos), nunca o motor.

**Interfaces:**
- Consome: `startGame`, `raceField`, `playerSuggestion` (T3), `createSession`, `tick`, `resume`, `results` (existentes).
- Produz `medidaReal(courseId, n): {win, top10, pos, p90LateMin}` — `n` jogos (`startGame(seed)`), a equipa do jogador com a sugestão, ordens por omissão; `win` é a vitória de qualquer ciclista de T0, `top10` idem; `pos` a melhor posição de T0 (média).

- [ ] **Passo 1: Escrever `tests/balanceReal.test.js`** (N pequeno, 20): em cada uma das 8 provas, `p90LateMin ≤ 70`; vitória de T0 ≤ 0.9 em todas e a média das 8 provas entre 0.15 e 0.75; nenhuma prova com `top10` de T0 = 0 em 20 corridas.
- [ ] **Passo 2: Correr** (no fundo) — registar os números reais no ledger. Se falhar por a UAE ser demasiado forte/fraca ou a Roubaix/Sanremo premiarem gregários, ajustar os atributos derivados (regra, não o motor) e voltar a correr; registar cada ajuste como ruling.
- [ ] **Passo 3: Commit** (só com autorização): `git commit -m "equilíbrio com plantéis reais"`.

---

### Tarefa 6: Documentação e verificação final

**Ficheiros:**
- Modificar: `docs/2026-12-23-gestao-ciclismo-design.md` (secção "Estado atual": passo 2a feito, equipas reais, convocatória, aviso de dados estimados)

- [ ] **Passo 1: Atualizar a documentação.**
- [ ] **Passo 2: Suite inteira no fundo** — Esperado: todas as suites PASS.
- [ ] **Passo 3: `npx expo export --platform android`** — Esperado: sem erros.
- [ ] **Passo 4: Percurso no browser a 375×812** (painel pane visível, `window.confirm = () => true`): Novo jogo → Ver prova → Escolher equipa → alterar a escolha (retirar um, trocar líder, "Sugestão") → Largar → correr até ao fim → resultado; época inteira com rotação; recarregar e "Continuar"; sem scroll horizontal. Repor o viewport a `desktop`.
- [ ] **Passo 5: Commit** (só com autorização): `git commit -m "documentação do passo 2a"`.

---

## Auto-revisão

- Cobertura da spec: equipas reais e UAE (T1, T3), 20 por equipa com especialidade (T1), convocatória 7 + líder com sugestão e botões (T2, T4), rivais por pontuação/forma (T2, T3), recuperação (T3 teste), gravação v2 e aviso (T3), 200 ciclistas na classificação (T3), fluxo (T4), equilíbrio (T5), documentação (T6). Sem lacunas.
- Consistência de nomes: `suggestLineup`, `validLineup`, `assignRoles`, `raceScore`, `raceField(game, index, playerLineup)`, `playerSuggestion`, `lineupModel`, `toggleSelection`, `setLeader`, `loadStatus` usados de igual modo em todas as tarefas.
