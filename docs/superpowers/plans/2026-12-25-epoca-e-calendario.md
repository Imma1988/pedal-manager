# Época e calendário — plano de implementação

> **Para quem executa:** usar superpowers:executing-plans (execução nativa, nesta sessão) ou superpowers:subagent-driven-development. Os passos usam caixas `- [ ]`.

**Objetivo:** uma época jogável com 8 clássicas de percursos réplica de 2026, com painel, resultado, classificações, fadiga entre provas e gravação automática.

**Arquitetura:** a lógica do jogo (`src/game.js`, `src/courses2026.js`, `src/storage.js`) é JavaScript sem imports de React, testada em Node/Jest. O estado é um único objeto JSON. Os ecrãs são componentes React Native (Expo) em `src/ui/`, alimentados por funções puras de "modelo de vista" (`src/ui/viewmodel.js`).

**Tecnologia:** Expo ~58, React Native 0.88, React 19, jest-expo, `@react-native-async-storage/async-storage` (novo).

**Desenho:** `docs/superpowers/specs/2026-12-25-epoca-e-calendario-design.md` (lê-o primeiro; contém os dados de percurso já recolhidos e as fontes).

## Restrições globais
- **Idioma:** textos do jogo e documentação em português de Portugal. Identificadores de código em inglês, strings de domínio em português.
- **Node** está em `~/.local/share/node` e não está no PATH. Todos os comandos node/npm/npx começam por `export PATH="$HOME/.local/bin:$HOME/.local/share/node/bin:$PATH"`. macOS: sem `timeout`; `sed -i ''`.
- Corre os testes a partir de `/Users/emanuelteixeira/Dev/gestao-ciclismo/app-ciclismo` com `npx jest <ficheiro>`. Corridas longas (equilíbrio) correm com `run_in_background`, a escrever em `/private/tmp/claude-502/s/558828845579/scratchpad/`.
- **Git:** o repositório é `app-ciclismo` (remoto `Imma1988/pedal-manager`, ramo `main`). **Só se faz commit/push quando o utilizador o pedir** (resposta habitual: "Commit e push"). Por isso os passos "Commit" abaixo dizem "deixar pronto"; o commit único (ou por tarefa) faz-se quando o utilizador autorizar. Identidade por commit: `git -c user.name="Emanuel Teixeira" -c user.email="imateixeira23054@gmail.com"`; trailer `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- **Não parar** o servidor Expo do utilizador (porta 8081, separador 2 do Terminal). Parar apenas processos que o próprio executor iniciou.
- O motor (`engine.js`, `ai.js`) fica como está; só se mexe onde uma tarefa o disser. `sampleClassic` e os testes existentes continuam a passar (suite atual: 17 ficheiros + `balance`).
- Segmentos de percurso: `{type, km, gradient}`, `km` inteiro ≥ 1; `type` ∈ `plano, colinas, pave, subida, descida, final`. Terra (gravel) modela-se como `pave`.
- `totalKm` de cada percurso é inteiro (arredondado); a distância oficial fica em `officialKm`.
- Jogador = equipa `T0` (`PLAYER_TEAM` em `src/ui/session.js`). Um jogo tem 10 equipas × 7 ciclistas (`generateField`).
- UI: manter a linguagem visual atual (`theme.js`, `kit.js`); alvos de toque ≥ 44 px; sem scroll horizontal da página a 375 px.

## Foco da revisão
Entradas e falhas que o desenho implica e que nenhum teste de tarefa óbvio cobre; cada linha tem o seu teste na tarefa indicada.
1. Gravação ausente, corrompida ou de outra versão → `loadGame` devolve `null` (vai para "Novo jogo"), nunca rebenta. (Tarefa 5)
2. `finishRace` chamado duas vezes para a mesma prova não duplica pontos nem fadiga; e não altera o objeto original. (Tarefa 4)
3. Percursos sem subida ≥ 6 % (Sanremo), muito longos (298 km) ou só com pavé/terra terminam sem exceção e com poucas pausas. (Tarefa 3)
4. A fadiga fica limitada, aplica-se também às equipas rivais, e 8 corridas seguidas não tornam ninguém inutilizável. (Tarefa 4)
5. Fechar a app a meio de uma corrida perde só essa corrida: o `game` guardado só muda em `finishRace`. (Tarefas 4 e 6)

---

### Tarefa 1: Momentos-chave definidos pelo percurso

**Ficheiros:**
- Modificar: `src/course.js`
- Testar: `tests/course.test.js` (acrescentar), `tests/momento.test.js` (acrescentar)

**Interfaces:**
- Consome: `buildCourse`, `keyMoments`, `momentInfo` atuais.
- Produz: `buildCourse(name, segments, extra = {})` → `{ name, segments, totalKm, ...extra }`. Campo opcional `moments: [{ km: number, text: string }]`. Se `course.moments` existe, `keyMoments(course)` devolve `[totalKm - 30, ...moments.map(m => m.km)]` ordenado, sem repetidos e só com valores > 0 (a regra automática "subida ≥ 6 %" deixa de se aplicar). `momentInfo(course, km)` devolve `text` do momento com esse `km`; o texto "Faltam 30 km para a meta" mantém-se. Sem `moments`, o comportamento atual não muda.

- [ ] **Passo 1: testes que falham** em `tests/course.test.js`:
  - `'keyMoments usa course.moments e ignora a regra automática de subidas'`: percurso 100 plano + 3 subidas de 3 km a 8 % + 20 plano, `moments: [{km: 20, text: 'A'}]` → `keyMoments` igual a `[20, totalKm - 30]` ordenado.
  - `'momentInfo devolve o texto definido no percurso'`: `momentInfo(c, 20)` é `'A'`; `momentInfo(c, totalKm - 30)` é `'Faltam 30 km para a meta'`.
  - `'buildCourse guarda campos extra e continua serializável'`: `JSON.parse(JSON.stringify(c))` igual a `c`.
  - `'sem moments o comportamento antigo mantém-se'`: `keyMoments(sampleClassic)` é `[170, 186]`.
- [ ] **Passo 2: correr** `npx jest tests/course.test.js` — esperado: os 3 primeiros falham, o 4.º passa.
- [ ] **Passo 3: implementar** em `src/course.js` o terceiro parâmetro de `buildCourse` e o ramo `course.moments` em `keyMoments`/`momentInfo`.
- [ ] **Passo 4: correr** `npx jest tests/course.test.js tests/momento.test.js tests/session.test.js` — esperado: tudo passa.
- [ ] **Passo 5: deixar pronto** (sem commit sem autorização).

---

### Tarefa 2: Os 8 percursos réplica de 2026

**Ficheiros:**
- Criar: `src/courses2026.js`
- Testar: `tests/courses2026.test.js`

**Interfaces:**
- Consome: `buildCourse`, `segmentAt` de `src/course.js`.
- Produz: `export const COURSES2026` — array de 8 percursos por esta ordem de calendário: `strade-bianche`, `milano-sanremo`, `ronde-van-vlaanderen`, `paris-roubaix`, `amstel-gold-race`, `fleche-wallonne`, `liege-bastogne-liege`, `il-lombardia`. Cada um é `buildCourse(nome, segmentos, { id, officialKm, source: string[], estimate: true, moments: [{km,text}], landmarks: [{name, km, type}] })`. `export function courseById(id)` devolve o percurso ou `undefined`.

**Regras de modelação** (decididas no desenho): fiel à distância, ordem e posição das subidas e dos sectores de pavé/terra e à meta; ligações aproximadas (`estimate: true`). Distâncias oficiais já recolhidas: Strade Bianche 201, Milano-Sanremo 298, Flandres ~271 (fontes 270–278: confirmar no site oficial e registar a escolha em comentário), Roubaix 258,3, Liège 259,5. Amstel, Flèche e Lombardia: pesquisar. Subidas curtas (Paterberg 360 m a 12,9 %) arredondam-se para 1 km com inclinação média ponderada (estimativa assinalada em comentário). Máximo 4 `moments` por percurso: os decisivos (Sanremo: antes da Cipressa e do Poggio; Flandres: antes do Kwaremont final e do Paterberg; Roubaix: antes de Arenberg, Mons-en-Pévèle e Carrefour de l'Arbre; Liège: antes da Redoute e da Roche-aux-Faucons; Strade Bianche: antes do último sector e de Santa Caterina). `moments[i].km` fica 2 km antes do início do troço decisivo; `text` diz o quê e a que distância ("A Cipressa começa daqui a 2 km (5,6 km a 4 %)"). Cada percurso tem de terminar com `final` e, quando a meta é em subida (Strade Bianche), com `subida` curta antes do `final`.

- [ ] **Passo 1: testes que falham** em `tests/courses2026.test.js`:
  - `'há 8 percursos com os ids e a ordem do calendário'`.
  - `'cada percurso é válido'` (para todos): `Math.abs(totalKm - officialKm) <= 1`; todos os `km` inteiros ≥ 1; tipos permitidos; último troço `final`; `source.length >= 1`; `moments.length` entre 1 e 4, cada `km` em `(0, totalKm)` e a distinta de `totalKm - 30`.
  - `'os pontos de referência caem no tipo certo'`: para cada `landmarks[i]`, algum de `[km-1, km, km+1]` tem `segmentAt(c, k).type === landmark.type`.
  - `'valores conhecidos'`: `officialKm` Sanremo 298, Roubaix 258.3, Liège 259.5, Strade Bianche 201; Roubaix: soma dos `pave` entre 53 e 57 e pelo menos 25 troços `pave`; Strade Bianche: soma dos `pave` entre 60 e 68; Flandres: pelo menos 12 troços `subida`; Sanremo: Poggio (`type: 'subida'`) a `totalKm - 5.6 ± 1` e Cipressa antes dele; Roubaix: pavé em `163` (Arenberg), `209.7` (Mons-en-Pévèle), `241.2` (Carrefour de l'Arbre); Liège: `subida` em `225.5` (Redoute) e `246.2` (Roche-aux-Faucons).
  - `'serializável'`: ida e volta por JSON igual.
  - `'courseById'` devolve o percurso certo e `undefined` para id desconhecido.
- [ ] **Passo 2: correr** `npx jest tests/courses2026.test.js` — esperado: falha (módulo não existe).
- [ ] **Passo 3: pesquisar e implementar** `src/courses2026.js`. Fontes: site oficial de cada prova e páginas de percurso (Cyclingstage, Cyclingnews, ProCyclingUK) já listadas no desenho. Para Roubaix, usar a lista dos 30 sectores com km e comprimento; para Flandres, as 16 subidas com posição; para Strade Bianche, os 14 sectores. Cada percurso leva `source` com os URLs usados e um comentário acima a dizer o que é estimativa.
- [ ] **Passo 4: correr** `npx jest tests/courses2026.test.js` — esperado: passa. Se um ponto de referência falhar, corrigir os troços, não o teste (salvo se a fonte oficial o contradisser; nesse caso registar o motivo em comentário).
- [ ] **Passo 5: deixar pronto.**

---

### Tarefa 3: Sessão com equipa externa e percursos novos

**Ficheiros:**
- Modificar: `src/ui/session.js` (`createSession`)
- Testar: `tests/session.test.js` (acrescentar), `tests/percursos2026.test.js` (novo)

**Interfaces:**
- Consome: `COURSES2026`/`courseById` (Tarefa 2), `generateField`.
- Produz: `createSession({ seed, fieldSeed, course, field })`: se `field` (`{teams, riders}`) vier, usa-o em vez de `generateField`. Os ciclistas de `field.riders` podem trazer `forma`, `fadiga`, `moral`; `createRace` já os lê.

- [ ] **Passo 1: testes que falham:**
  - em `tests/session.test.js`, `'createSession usa o plantel recebido e respeita a fadiga'`: gerar um `field`, pôr `fadiga: 50` no líder `T0`, criar a sessão com `field` e verificar que o ciclista no estado tem `fadiga` 50 e `energy` 85; e que `session.field` é o mesmo objeto.
  - em `tests/percursos2026.test.js`, `'cada percurso de 2026 termina sem exceção'` (para cada percurso, 1 semente): correr `tick`/`resume` até `isFinished`, com guarda de 3000 iterações; verificar 70 resultados; número de pausas (`resume` chamados) ≤ 4 + `moments.length` + 20; km das pausas por momento incluem `totalKm - 30`.
  - `'Sanremo e Roubaix: ninguém fica por acabar e o vencedor vem do grupo da frente'`: o vencedor está a menos de 20 s do 2.º em pelo menos uma das 3 sementes testadas (verificação de sanidade, não de equilíbrio).
- [ ] **Passo 2: correr** `npx jest tests/session.test.js tests/percursos2026.test.js` — esperado: falha o primeiro teste novo (e/ou exceção nos percursos).
- [ ] **Passo 3: implementar** o parâmetro `field`. Se o smoke test falhar por causa de `ai.js`/`engine.js` em percursos longos ou sem subida, corrigir o mínimo necessário e escrever um teste para o caso (por exemplo `lastClimb` nulo, ataques "faltam 30 km" em percurso de 298 km).
- [ ] **Passo 4: correr** `npx jest --testPathIgnorePatterns balance` — esperado: todos passam (balanço fica para a Tarefa 7).
- [ ] **Passo 5: deixar pronto.**

---

### Tarefa 4: Lógica da época (`game.js`)

**Ficheiros:**
- Criar: `src/game.js`
- Testar: `tests/game.test.js`

**Interfaces:**
- Consome: `generateField` (`src/field.js`), `COURSES2026`/`courseById`, `results` (`src/engine.js`).
- Produz (todas puras; nenhuma muta os argumentos):
  - `GAME_VERSION = 1`; `POINTS = [25, 20, 16, 13, 11, 9, 7, 5, 3, 1]`; `FATIGUE = { carry: 0.5, perEnergy: 0.25, max: 80 }`.
  - `startGame(seed: number): Game` com `{ version, seed, season: 1, playerTeamId: 'T0', teams, riders, calendar: [{ courseId, done: false, result: null }], }`; os `riders` trazem `forma: 70, fadiga: 0, moral: 50`.
  - `raceSeed(game, index): number` (determinista; difere por prova e por época).
  - `currentRace(game): { index, course, seed } | null` (primeira não feita; `null` no fim).
  - `raceField(game): { teams, riders }` (para `createSession`).
  - `finishRace(game, index, raceState): Game` — regista `result = { positions: [{riderId, teamId, position, timeSec}] }` (todos), marca `done`, atualiza a fadiga de **todos** os ciclistas: `fadiga' = clamp(round(fadiga * carry + perEnergy * (100 - energyFinal)), 0, max)`. Se `calendar[index].done` já for verdadeiro devolve `game` sem alterações.
  - `standings(game): { teams: [{teamId, name, points, wins}], riders: [{riderId, name, teamId, points, wins}] }` ordenado por pontos, depois vitórias, depois nome.
  - `isSeasonOver(game): boolean`; `newSeason(game): Game` (época+1, calendário reposto, fadiga 0, classificações a zero).

- [ ] **Passo 1: testes que falham** em `tests/game.test.js`:
  - `'startGame é determinista e serializável'`: duas chamadas com a mesma semente dão objetos iguais; ida e volta por JSON igual; 8 provas, `calendar[0].courseId === 'strade-bianche'`; 70 ciclistas com forma 70/fadiga 0/moral 50.
  - `'currentRace devolve a primeira prova por fazer'` e `null` depois de todas feitas.
  - `'finishRace regista resultado, pontos e não altera o jogo original'`: simular uma corrida curta de teste (percurso `sampleClassic` ou a Tarefa 2) até ao fim; `finishRace` devolve novo objeto; o original mantém `done: false` e fadigas a 0 (Foco 5).
  - `'o vencedor ganha 25 pontos e a equipa soma os pontos dos seus'`: `standings(g).riders[0].points === 25`; soma dos pontos das equipas = soma de `POINTS` (todos os pontos atribuídos aparecem uma vez).
  - `'finishRace repetido para a mesma prova é ignorado'`: segundo resultado igual (`toBe` o mesmo objeto); pontos não duplicam (Foco 2).
  - `'a fadiga sobe para todos e fica limitada'`: depois de 1 corrida, fadiga média > 0 em equipas rivais também; `max ≤ FATIGUE.max`; depois de 8 corridas simuladas seguidas a fadiga média ≤ 50 e o máximo ≤ 80 (Foco 4).
  - `'isSeasonOver e newSeason'`: após as 8 provas `isSeasonOver` é verdadeiro e `currentRace` é `null`; `newSeason` repõe tudo a zero e mantém plantel e semente.
  - `'raceSeed difere por prova e por época'`.
- [ ] **Passo 2: correr** `npx jest tests/game.test.js` — esperado: falha (módulo não existe).
- [ ] **Passo 3: implementar** `src/game.js`. Cada prova simulada nos testes usa `createSession` com `field: raceField(game)`, `course`, `seed`, e corre `tick`/`resume` até ao fim; criar um auxiliar de teste `playRace(game, index)` em `tests/helpers/playRace.js` (reutilizado na Tarefa 7) que devolve `raceState`.
- [ ] **Passo 4: correr** `npx jest tests/game.test.js` — esperado: passa (pode demorar alguns minutos por causa das 8 corridas; usar `run_in_background` para esse ficheiro).
- [ ] **Passo 5: deixar pronto.**

---

### Tarefa 5: Gravação

**Ficheiros:**
- Criar: `src/storage.js` (puro), `src/ui/storage.js` (liga ao AsyncStorage)
- Modificar: `package.json` (dependência)
- Testar: `tests/storage.test.js`

**Interfaces:**
- Consome: `GAME_VERSION`.
- Produz: `createStorage(backend)` com `backend = { getItem(k): Promise<string|null>, setItem(k, v): Promise<void>, removeItem(k): Promise<void> }`; devolve `{ saveGame(game): Promise<boolean>, loadGame(): Promise<Game|null>, clearGame(): Promise<void> }`. Chave `pedal-manager:game`. `loadGame` devolve `null` se não existir, se o JSON for inválido, se `version !== GAME_VERSION` ou se faltarem `calendar`/`riders`/`teams`. `saveGame` devolve `false` (sem lançar) se o backend falhar. `src/ui/storage.js` exporta `saveGame`, `loadGame`, `clearGame` ligados a `@react-native-async-storage/async-storage`.

- [ ] **Passo 1: testes que falham** em `tests/storage.test.js`, com um backend em memória:
  - `'guarda e carrega o mesmo jogo'` (ida e volta com um `startGame(1)`).
  - `'sem gravação devolve null'`.
  - `'JSON corrompido devolve null'`, `'versão desconhecida devolve null'`, `'objeto sem calendário devolve null'` (Foco 1).
  - `'falha do backend em saveGame devolve false e não lança'`.
  - `'clearGame apaga a gravação'`.
- [ ] **Passo 2: correr** `npx jest tests/storage.test.js` — esperado: falha.
- [ ] **Passo 3: instalar** `npx expo install @react-native-async-storage/async-storage` (confirma que a versão fica compatível com o SDK) e **implementar** os dois ficheiros.
- [ ] **Passo 4: correr** `npx jest tests/storage.test.js` — esperado: passa. Depois `npx expo export --platform android --output-dir /private/tmp/claude-502/s/558828845579/scratchpad/export-check` — esperado: o bundle compila sem erros (apagar a pasta depois).
- [ ] **Passo 5: deixar pronto.**

---

### Tarefa 6: Ecrãs e fluxo da época

**Ficheiros:**
- Criar: `src/ui/viewmodel.js` (puro), `src/ui/HomeScreen.js`, `src/ui/DashboardScreen.js`, `src/ui/ResultScreen.js`, `src/ui/SeasonEndScreen.js`
- Modificar: `App.js`, `src/ui/RaceScreen.js`
- Testar: `tests/viewmodel.test.js`

**Interfaces:**
- Consome: `game.js`, `src/ui/storage.js`, `createSession`, temas (`theme.js`, `kit.js`, `Profile.js`).
- Produz em `viewmodel.js` (puras):
  - `dashboardModel(game): { season, nextRace: { name, km, segments, index, total } | null, myTeam: { rank, points, name }, teamTable: [{rank, name, points, mine}] (top 5 + a minha se fora) , riderTable: [...] (top 5) }`.
  - `resultModel(game, index): { raceName, top10: [{position, name, teamName, points, mine}], mine: [{position, name, points}], winnerTimeSec }`.
  - `seasonEndModel(game): { season, champion, myRank, teamTable }`.
- `RaceScreen` passa a receber `{ game, raceIndex, onFinish(raceState) }`: cria a sessão com `course`, `seed` e `field` do jogo; remove o botão "nova corrida"; quando a corrida acaba mostra o botão "Ver resultado" que chama `onFinish(session.state)`.
- `App.js`: estado `screen ∈ {loading, home, dashboard, race, result, seasonEnd}` + `game`. No arranque faz `loadGame()`; "Continuar" só ativo se existir gravação; "Novo jogo" com confirmação (`Alert`) quando já há gravação e semente nova; "Jogar corrida" abre a prova; `onFinish` faz `finishRace`, `saveGame` (a falha de gravação mostra aviso mas não bloqueia) e vai para o resultado; depois painel, ou ecrã de fim de época quando `isSeasonOver`; "Nova época" faz `newSeason` e grava.

- [ ] **Passo 1: testes que falham** em `tests/viewmodel.test.js` (jogo de teste com 2 provas feitas por `playRace`):
  - `'dashboardModel mostra a próxima prova, a minha posição e a tabela'`: `nextRace.name` é o da 3.ª prova, `index` 2, `total` 8; `teamTable` tem no máximo 6 linhas e inclui sempre a minha equipa (`mine: true`).
  - `'dashboardModel sem corridas por fazer tem nextRace null'`.
  - `'resultModel devolve top 10 com pontos e marca os meus'`: `top10[0].points === 25`, `top10.length === 10`, `mine` tem os 7 ciclistas da equipa `T0` com posições.
  - `'seasonEndModel indica o campeão e a minha posição'`.
  - `'o jogo só muda em finishRace'`: `dashboardModel` não altera `game` (comparação profunda antes/depois) (Foco 5).
- [ ] **Passo 2: correr** `npx jest tests/viewmodel.test.js` — esperado: falha.
- [ ] **Passo 3: implementar** `viewmodel.js` (a lógica, sem UI).
- [ ] **Passo 3b: orientação de design antes dos ecrãs.** Invocar a skill `ui-ux-pro-max:ui-ux-pro-max` (stack `react-native`, telemóvel): correr as pesquisas `--domain ux` para navegação entre ecrãs, tabelas/listas em ecrã pequeno e feedback de toque, e `--stack react-native` para listas e áreas seguras; ler `references/pro-rules.md`. Invocar também `taste-skill:design-taste-frontend` para que os ecrãs novos não pareçam gerados por IA (hierarquia clara, sem cartões repetidos, sem decoração gratuita). Resumir em 5–8 linhas no próprio ficheiro de ecrã (comentário) as decisões tiradas. **Não mudar** o aspeto do ecrã da corrida nem o tema (`theme.js`): os ecrãs novos têm de parecer da mesma app.
- [ ] **Passo 3c: implementar os ecrãs e o fluxo** (`HomeScreen`, `DashboardScreen`, `ResultScreen`, `SeasonEndScreen`, `App.js`, `RaceScreen`). Seguir o estilo existente; texto em pt-PT; botões grandes (≥ 44 px); o perfil da próxima prova reutiliza `Profile.js` (ver como `RaceScreen` o usa).
- [ ] **Passo 4: correr** `npx jest tests/viewmodel.test.js` e a suite sem `balance`: esperado tudo a passar.
- [ ] **Passo 4b: lista de verificação de interfaces móveis** (`ui-ux-pro-max`, "Before Delivering App UI" em `references/pro-rules.md`): contraste ≥ 4,5:1, alvos de toque, estados de carregamento e de erro (gravação a falhar), ícones sem emoji, área segura no Android, sem scroll horizontal. Corrigir o que falhar antes de seguir.
- [ ] **Passo 5: verificar no navegador** (painel integrado, `http://localhost:8081`, 375×812; o servidor é o do utilizador): Novo jogo → painel → jogar a 1.ª prova a ×4 → resultado com pontos → painel com a prova seguinte; recarregar a página → "Continuar" volta ao painel na 2.ª prova; sem scroll horizontal (`scrollWidth === innerWidth`). Repor a janela a `desktop` no fim.
- [ ] **Passo 6: deixar pronto.**

---

### Tarefa 7: Equilíbrio por prova

**Ficheiros:**
- Criar: `tests/balance2026.test.js`
- Modificar (só se os números o exigirem): `TUNING`/constantes em `src/engine.js`, `src/ai.js`
- Reutiliza: `tests/helpers/playRace.js` (Tarefa 4)

**Interfaces:**
- Consome: `COURSES2026`, `createSession`, `generateField`.
- Produz: nada de novo para outras tarefas.

- [ ] **Passo 1: medir antes de fixar limites.** Escrever um script temporário que, para cada percurso e N=150 corridas (ordens por omissão do jogador), regista: percentagem de vitórias do líder do jogador com `leaderRank` 1, 3 e 8; mediana e p90 do atraso dos últimos; tempo do vencedor. Correr em background e guardar a tabela em `/private/tmp/claude-502/s/558828845579/scratchpad/balance2026.txt`.
- [ ] **Passo 2: escrever `tests/balance2026.test.js`** com os limites decididos a partir da tabela, por percurso: (a) o líder rank 1 ganha mais que o rank 3, e este mais que o rank 8; (b) nenhuma prova é impossível nem trivial para o rank 1: vitórias entre 10 % e 65 %; (c) o rank 8 ganha ≤ 8 %; (d) p90 de atraso dos últimos ≤ 45 min. Se algum percurso sair destes limites, afinar `TUNING` por tipo de troço (nunca por percurso) e repetir o passo 1; registar em comentário no teste os números finais e a data.
- [ ] **Passo 3: correr** `npx jest tests/balance2026.test.js` em background — esperado: passa. Depois a suite completa, incluindo `tests/balance.test.js` e `tests/atrasos.test.js` (o motor mudou? se sim, reabrir os seus limites só com justificação escrita).
- [ ] **Passo 4: deixar pronto.**

---

## Verificação final
- [ ] `npx jest` (suite completa, em background) — esperado: todos os ficheiros passam; anotar o resumo.
- [ ] `npx expo export --platform android --output-dir <scratchpad>/export-final` — esperado: bundle sem erros; apagar a pasta.
- [ ] Jogar uma época inteira no navegador (375×812, ×4): 8 provas, classificação final, "Nova época"; confirmar que `Continuar` retoma a meio da época depois de recarregar.
- [ ] Atualizar `docs/2026-12-23-gestao-ciclismo-design.md` ou o README com o estado (passo 1 da fase 2 feito; próximos: plantel e treino).
- [ ] Pedir ao utilizador autorização para commit e push.
