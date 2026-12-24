# Protótipo do motor de corrida — plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: usar superpowers:subagent-driven-development ou superpowers:executing-plans para executar este plano tarefa a tarefa. Os passos usam caixas `- [ ]`.

**Objetivo:** construir o motor de corrida híbrido (abordagem C) com ordens táticas, e provar com 500 corridas simuladas que as ordens mudam o resultado, antes de construir o resto do jogo.

**Arquitetura:** módulos JavaScript simples (ES modules) em `src/`, sem dependências de React Native nem do Expo. A corrida avança em passos de 1 km; cada ciclista tem energia e ordem próprias; os grupos formam-se por proximidade de tempo. Um ecrã mínimo em React Native (Expo) serve só para "sentir" as ordens. É descartável: só passa para o jogo se o critério da Tarefa 8 passar.

**Tecnologia:** React Native com Expo (projeto `app-ciclismo/`, modelo em branco), motor em JavaScript simples, testes com Jest em Node, `react-native-svg` para o perfil de altimetria. Node está em `~/.local/share/node/bin` (pôr no PATH nos comandos). Os comandos e versões exatos do Expo e do Jest confirmam-se na documentação atual (plugin Context7) antes de os usar.

**Desenho:** `docs/2026-12-23-gestao-ciclismo-design.md`

## Restrições globais
- **React Native com Expo** (decisão final do utilizador). Todos os caminhos deste plano são relativos a `app-ciclismo/`.
- Texto visível ao jogador em português de Portugal.
- `src/` não pode importar `react`, `react-native` nem `expo*` (o motor corre em Node nos testes).
- Todo o estado da corrida é JSON puro (guardar com `JSON.stringify` e retomar tem de dar o mesmo resultado).
- Aleatoriedade só através de `src/rng.js` (mesma semente = mesma corrida).
- Atributos de 1 a 100; 6 atributos: `montanha`, `contrarrelogio`, `sprint`, `classicas`, `resistencia`, `descida`.
- Passo de simulação: 1 km. Pausas automáticas nos momentos-chave (antes de subida difícil, últimos 30 km).
- Ecrã de teste pensado primeiro para telemóvel, vertical, ordens em botões grandes.

## Foco da revisão (casos que o desenho implica mas não nomeia)
1. Ciclista com energia a 0 continua a andar mais devagar, nunca fica parado nem dá divisão por zero.
2. Percurso cujo último troço tem menos de 1 km, ou com km fracionários: a corrida termina e a soma dos passos é o total.
3. Equipa com menos de 7 ciclistas (lesão): a corrida corre na mesma.
4. Ordens para um ciclista que já acabou, ou com identificador inexistente, são ignoradas sem erro.
5. Mesma semente e mesmas ordens dão resultado idêntico, mesmo depois de guardar o estado em JSON a meio e retomar.

## Estrutura de ficheiros
- `src/rng.js`: gerador de números aleatórios com estado em JSON.
- `src/course.js`: percursos e momentos-chave.
- `src/field.js`: gera 10 equipas fictícias com ciclistas.
- `src/engine.js`: a simulação (grupos, energia, ordens, eventos).
- `src/ai.js`: ordens das equipas rivais.
- `src/policies.js`: políticas de ordens usadas nos testes de equilíbrio (nenhuma, boas, más).
- `jest.config.js` e `tests/*.test.js`: um ficheiro de teste por módulo (Jest, em Node).
- `tests/balance.test.js`: corre as 500 corridas e escreve o critério.
- Ecrã de teste: o ecrã inicial do projeto Expo (`App.js`), mais `src/ui/RaceScreen.js`, `src/ui/Profile.js`, `src/ui/OrderBar.js`.

---

### Tarefa 1: Projeto Expo, Jest e gerador aleatório

**Ficheiros:**
- Criar: `app-ciclismo/` (projeto Expo em branco), `jest.config.js`, `src/rng.js`, `tests/rng.test.js`

**Interfaces:**
- Produz: `createRngState(seed: number): { s: number }`; `nextFloat(state: { s: number }): number` (devolve [0,1), altera `state`; algoritmo mulberry32).

- [ ] **Passo 1:** Confirmar na documentação atual (Context7, se ativo; senão a página oficial do Expo) o comando de criação do projeto e de Jest para Expo. Com `PATH="$HOME/.local/share/node/bin:$PATH"`, criar `app-ciclismo/` com o modelo em branco, instalar Jest e `react-native-svg`, e correr `git init`.
- [ ] **Passo 2: Testes que falham** em `tests/rng.test.js` (Jest): `mesma semente dá a mesma sequência` (10 valores iguais); `sementes diferentes dão sequências diferentes`; `valores ficam em [0,1)` (1000 valores); `estado sobrevive a JSON` (copiar com `JSON.parse(JSON.stringify(state))` a meio dá a mesma continuação).
- [ ] **Passo 3: Correr e ver falhar.** `npx jest`. Esperado: falha por `src/rng.js` não existir.
- [ ] **Passo 4:** Implementar `src/rng.js` com as assinaturas acima.
- [ ] **Passo 5: Correr e ver passar.** Esperado: `Tests: 4 passed`.
- [ ] **Passo 6: Commit** `git add -A && git commit -m "projeto expo, jest e rng"`.

### Tarefa 2: Percursos e momentos-chave

**Ficheiros:**
- Criar: `src/course.js`, `tests/course.test.js`

**Interfaces:**
- Consome: nada.
- Produz: tipo `Segment = { type: 'plano'|'colinas'|'pave'|'subida'|'descida'|'final', km: number, gradient: number }`; `buildCourse(name: string, segments: Segment[]): { name, segments, totalKm }`; `segmentAt(course, km: number): Segment` (o troço que contém o quilómetro; o último troço para `km >= totalKm`); `keyMoments(course): number[]` (quilómetros ordenados, sem repetidos: 2 km antes do início de cada `subida` com `gradient >= 6`, e `totalKm - 30`); `sampleClassic: Course` com cerca de 200 km, que acaba numa `subida` de 5 km a 8 % seguida de `descida` e `final` de 3 km.

- [ ] **Passo 1: Testes que falham:** `totalKm soma os troços`; `segmentAt devolve o troço certo nas fronteiras` (km 0, fronteira exata, `totalKm`); `keyMoments inclui totalKm-30 e 2 km antes da subida dura`; `keyMoments ordenados e sem repetidos`; `troço final fracionário (0.4 km) é aceite` (caso 2 do foco).
- [ ] **Passo 2:** Correr e ver falhar.
- [ ] **Passo 3:** Implementar `src/course.js`.
- [ ] **Passo 4:** Correr: tudo passa.
- [ ] **Passo 5: Commit** `"percursos e momentos-chave"`.

### Tarefa 3: Ciclistas e equipas fictícias

**Ficheiros:**
- Criar: `src/field.js`, `tests/field.test.js`

**Interfaces:**
- Consome: `createRngState`, `nextFloat`.
- Produz: tipo `Rider = { id: string, teamId: string, name: string, attrs: { montanha, contrarrelogio, sprint, classicas, resistencia, descida: number }, role: 'lider'|'gregario'|'sprinter' }`; `generateField(seed: number, playerTeamId = 'T0'): { teams: { id: string, name: string, riderIds: string[] }[], riders: Rider[] }` → 10 equipas (`T0`…`T9`), 7 ciclistas cada, 1 `lider` por equipa; atributos inteiros entre 35 e 95; o líder da equipa do jogador fica por volta do 3.º melhor líder para o `sampleClassic` (um favorito, mas não o maior).

- [ ] **Passo 1: Testes que falham:** `10 equipas com 7 ciclistas e 1 líder cada`; `atributos entre 1 e 100 e inteiros`; `mesma semente dá o mesmo campo`; `ids únicos`; `líder do jogador é o 2.º, 3.º ou 4.º melhor líder` (mede pela média de `montanha` e `classicas`).
- [ ] **Passo 2:** Correr e ver falhar.
- [ ] **Passo 3:** Implementar `generateField` (nomes fictícios gerados de listas curtas; escolhe o líder da equipa do jogador por ranking depois de gerar).
- [ ] **Passo 4:** Correr: tudo passa.
- [ ] **Passo 5: Commit** `"campo de equipas fictícias"`.

### Tarefa 4: Motor — corrida sem ordens

**Ficheiros:**
- Criar: `src/engine.js`, `tests/engine.test.js`

**Interfaces:**
- Consome: `buildCourse`, `segmentAt`, `generateField`, `createRngState`, `nextFloat`.
- Produz:
  - `createRace({ course, riders: Rider[], playerTeamId: string, seed: number }): RaceState`. `RaceState` é JSON puro: `{ course, km, riders: RiderState[], rng: {s}, log: GameEvent[], playerTeamId, teamEffort: { [teamId]: 'baixa'|'normal'|'alta' } }` (`teamEffort` começa vazio, o que equivale a `'normal'`) com `RiderState = { id, teamId, attrs, role, timeSec: number, energy: number, order: string, finished: boolean }`.
  - `stepKm(state: RaceState, orders: Orders = {}): GameEvent[]`: avança 1 km (ou o que falta), altera `state`, acrescenta os eventos novos a `state.log` e devolve-os.
  - `isFinished(state): boolean`; `groups(state): { riderIds: string[], timeSec: number, gapSec: number }[]` (por tempo, o primeiro tem `gapSec` 0); `results(state): { riderId, teamId, position, timeSec }[]`.
  - `GameEvent = { km: number, kind: 'ataque'|'descolou'|'apanhado'|'fuga'|'queda'|'chegada', riderId?: string, text: string, cause: string }` (`text` em português para o relato; `cause` diz porquê, por exemplo `"energia 12 depois de 3 subidas"`).
  - `Orders = { teams?: { [teamId]: { effort: 'baixa'|'normal'|'alta' } }, riders?: { [riderId]: string } }` (usado na Tarefa 5).

**Regras do passo (valores iniciais, afinados na Tarefa 8):**
- Habilidade do ciclista no troço: `plano→resistencia`, `colinas`/`pave→classicas`, `subida→montanha`, `descida→descida`, `final→sprint`.
- Velocidade base (km/h): plano 42, colinas 36, pave 34, subida 18, descida 55, final 44. Capacidade `vmax = base × (0.85 + 0.30 × habilidade/100) × (0.7 + 0.3 × clamp(energia/100, 0, 1)) × (1 + ruído)` com ruído aleatório em ±2 %. Nunca zero (caso 1 do foco).
- Grupos: ordenar por `timeSec`; quem está a ≤ 8 s do anterior fica no mesmo grupo.
- Ritmo do grupo: o maior `vmax × esforço` entre os membros com ordem `controlar`, `atacar` ou `fuga`; se não houver nenhum, a mediana do grupo. Cada ciclista anda `min(vmax, ritmo do grupo)`, exceto `atacar` e `fuga`, que andam ao seu ritmo escolhido e saem do grupo.
- Multiplicadores de esforço por ordem: `poupar` 0.80, `esperar_sprint` 0.88, `seguir`/`proteger` 0.90, `controlar` 0.95, `fuga` 0.98, `atacar` 1.00. Esforço da equipa: `baixa` 0.95, `normal` 1.00, `alta` 1.05.
- Energia gasta por km: `custo[troço] × (velocidade / velocidade_fresco)² × (1 − 0.4 × resistencia/100) × (0.75 se em grupo de 5 ou mais e sem ser quem puxa)`, com `custo` plano 0.25, colinas 0.5, pave 0.6, subida 0.9, descida 0, final 0.8; descida recupera 0.5. Energia mínima 0, inicial 100.
- Queda: probabilidade 0.0004 por km e ciclista (×2 em `pave` e `descida`); perde 60 s e 20 de energia; gera evento `queda`.
- `timeSec += 3600 / velocidade`.

- [ ] **Passo 1: Testes que falham:** `mesma semente dá o mesmo resultado`; `a corrida termina e todos têm tempo`; `o relato tem um evento chegada por ciclista`; `ciclista sem energia continua a avançar` (força `energy = 0`; caso 1); `percurso com último troço de 0.4 km termina` (caso 2); `equipa com 5 ciclistas corre` (caso 3); `estado sobrevive a JSON a meio da corrida` (guardar com `JSON.parse(JSON.stringify(state))` ao km 100 e acabar dá o mesmo `results` — caso 5); `o melhor trepador ganha mais vezes numa subida final do que o pior` (200 sementes, `montanha` 90 contra 40 e restantes iguais).
- [ ] **Passo 2:** Correr e ver falhar.
- [ ] **Passo 3:** Implementar `createRace`, `stepKm`, `isFinished`, `groups`, `results` com as regras acima. Eventos: `descolou` quando um ciclista fica a mais de 8 s do seu grupo; `apanhado` quando dois grupos se juntam; `chegada` ao cruzar a meta.
- [ ] **Passo 4:** Correr: tudo passa.
- [ ] **Passo 5: Commit** `"motor: corrida sem ordens"`.

### Tarefa 5: Motor — ordens táticas

**Ficheiros:**
- Modificar: `src/engine.js`, `tests/engine.test.js`

**Interfaces:**
- Consome: `stepKm`, `Orders` da Tarefa 4.
- Produz: ordens válidas: gregário `'controlar' | 'proteger' | 'fuga' | 'poupar'`, líder `'seguir' | 'atacar' | 'esperar_sprint'`; omissão: gregário `proteger`, líder `seguir`, sprinter `esperar_sprint`. `stepKm` aplica `orders.riders[id]` (persistindo a ordem em `RiderState.order` até nova ordem) e `orders.teams[teamId].effort` (persiste em `state.teamEffort`, valor `'normal'` por omissão). Ordens para ids inexistentes, ciclistas que já acabaram ou valores inválidos são ignoradas sem erro (caso 4). Cada mudança de ordem para `atacar` ou `fuga` gera evento `ataque` ou `fuga`.

- [ ] **Passo 1: Testes que falham:** `ordem desconhecida é ignorada`; `ordem para id inexistente ou ciclista que acabou não dá erro`; `líder em atacar abre diferença ao pelotão numa subida`; `gregário em fuga sai do grupo e gera evento fuga`; `poupar gasta menos energia do que controlar em 20 km de plano`; `esforço da equipa alta gasta mais energia do que baixa`; `a ordem persiste nos km seguintes`.
- [ ] **Passo 2:** Correr e ver falhar.
- [ ] **Passo 3:** Implementar a leitura e a persistência das ordens e os eventos novos.
- [ ] **Passo 4:** Correr: tudo passa.
- [ ] **Passo 5: Commit** `"motor: ordens táticas"`.

### Tarefa 6: Ordens das equipas rivais

**Ficheiros:**
- Criar: `src/ai.js`, `tests/ai.test.js`

**Interfaces:**
- Consome: `RaceState`, `Orders`, `keyMoments`.
- Produz: `aiOrders(state: RaceState, teamId: string): Orders` (só ordens dessa equipa). Regras: nos primeiros 40 km, 2 gregários (os de menor média de atributos) vão para `fuga`; a equipa com o líder de melhor `montanha` + `classicas` põe os outros gregários em `controlar` até 5 km antes da última subida e depois em `proteger`; o líder de cada equipa passa a `atacar` no início da última subida se tiver pelo menos 50 de energia, senão fica `seguir`. Devolve `{}` para ciclistas já acabados.

- [ ] **Passo 1: Testes que falham:** `rival põe 2 gregários em fuga ao km 5`; `líder rival ataca no início da última subida com energia 80`; `líder rival com energia 30 não ataca`; `não devolve ordens para equipas inexistentes nem para quem acabou`.
- [ ] **Passo 2:** Correr e ver falhar.
- [ ] **Passo 3:** Implementar `src/ai.js`.
- [ ] **Passo 4:** Correr: tudo passa.
- [ ] **Passo 5: Commit** `"ordens das equipas rivais"`.

### Tarefa 7: Relato com causa

**Ficheiros:**
- Modificar: `src/engine.js`, `tests/engine.test.js`

**Interfaces:**
- Consome: `GameEvent`.
- Produz: todos os eventos têm `text` em português do relato (ex.: `"Km 172: Marco Silva ataca na subida"`) e `cause` não vazio que explica a decisão (energia, ordem recebida, vento ou queda). `descolou` indica a energia do ciclista e o troço; `apanhado` indica quem puxou. Sem eventos duplicados para o mesmo ciclista no mesmo km.

- [ ] **Passo 1: Testes que falham:** `todos os eventos têm text e cause não vazios`; `descolou menciona energia`; `sem eventos repetidos por ciclista e km`.
- [ ] **Passo 2:** Correr e ver falhar.
- [ ] **Passo 3:** Completar os textos e causas no motor.
- [ ] **Passo 4:** Correr: tudo passa.
- [ ] **Passo 5: Commit** `"relato com causa"`.

### Tarefa 8: Teste de equilíbrio — as ordens contam?

**Ficheiros:**
- Criar: `src/policies.js`, `tests/balance.test.js`, `tests/policies.test.js`

**Interfaces:**
- Consome: `createRace`, `stepKm`, `isFinished`, `results`, `aiOrders`, `generateField`, `sampleClassic`, `keyMoments`.
- Produz: `type Policy = (state: RaceState) => Orders` (ordens da equipa do jogador); `nonePolicy` (sem ordens); `goodPolicy` (gregários em `proteger`, líder em `poupar` e esforço `baixa` até ao início da última subida; nesse km o líder passa a `atacar` e o esforço a `alta`; depois da subida o líder passa a `esperar_sprint`); `badPolicy` (líder `atacar` e esforço `alta` ao km 20; gregários em `fuga`); `runBatch({ policy, n, baseSeed }): { winRate: number, avgPosition: number }` (campo fixo com `generateField(1)`, corrida `i` usa a semente `baseSeed + i`, as outras equipas usam `aiOrders`, mede a vitória do líder do jogador).

**Critério de passagem (do desenho):** em 500 corridas, `winRate(goodPolicy) − winRate(nonePolicy) ≥ 0.10` e `winRate(nonePolicy) − winRate(badPolicy) ≥ 0.10`.

- [ ] **Passo 1: Testes que falham** (`tests/policies.test.js`): `runBatch é determinístico para a mesma baseSeed`; `nonePolicy devolve ordens vazias`; `goodPolicy muda o líder para atacar no km da última subida`.
- [ ] **Passo 2:** Correr e ver falhar. Implementar `src/policies.js`; correr: passam.
- [ ] **Passo 3:** Criar `tests/balance.test.js` (Jest): corre 500 corridas por política, escreve na consola `nenhuma X%, boas Y%, más Z%` e falha se o critério não passar.
- [ ] **Passo 4: Correr e afinar.** Correr `npx jest tests/balance.test.js`. Se falhar, ajustar só as constantes do motor listadas na Tarefa 4 e a força do líder do jogador (nunca o critério) e repetir até passar. Máximo 10 voltas de afinação.
- [ ] **Passo 5: Se ao fim de 10 voltas continuar a falhar,** parar e dizer ao utilizador os três números e o que se tentou. É o resultado que o protótipo existe para mostrar.
- [ ] **Passo 6: Commit** `"teste de equilíbrio: critério passa"` (só quando passar).

### Tarefa 9: Ecrã de teste em React Native

**Ficheiros:**
- Criar: `src/ui/RaceScreen.js`, `src/ui/Profile.js`, `src/ui/OrderBar.js`
- Modificar: `App.js` (mostra `RaceScreen`)

**Interfaces:**
- Consome: `createRace`, `stepKm`, `isFinished`, `groups`, `results`, `aiOrders`, `keyMoments`, `generateField`, `sampleClassic`.
- Produz: um ecrã vertical. De cima para baixo: `Profile` (perfil de altimetria em `react-native-svg`, com pontos para os grupos); lista de grupos com diferenças de tempo; relato (`FlatList`); `OrderBar` com botões grandes: **Líder**: Seguir / Atacar / Esperar sprint; **Gregários**: Controlar / Proteger / Fuga / Poupar; **Esforço**: Baixo / Normal / Alto; **Tempo**: Pausa / ×1 / ×4. O tempo corre sozinho (1 km por segundo em ×1) e pausa nos `keyMoments`. No fim mostra a classificação. As ordens aplicam-se a todos os gregários da equipa do jogador.

- [ ] **Passo 1:** Construir os três componentes e ligá-los em `App.js`.
- [ ] **Passo 2: Correr.** `npx expo start`. Abrir no telemóvel pelo Expo Go (QR), e na versão web (`w`) com o navegador em 375×812. Esperado: a corrida corre, pausa nos momentos-chave, os botões alteram as ordens e o relato diz porquê.
- [ ] **Passo 3: Verificar com a Argent** (skills `argent-metro-debugger` e `argent-ui-testing`), se houver simulador (Xcode ou Android Studio instalado): `debugger-status` ligado; uma corrida completa por `run-sequence`; `screenshot` do ecrã da corrida; `debugger-log-registry` sem erros.
- [ ] **Passo 4: Commit** `"ecrã de teste em react native"`.

---

## Revisão contra o desenho
- Motor híbrido C, ordens por papel, passos de 1 km, grupos por regra: Tarefas 4 e 5.
- Relato que explica a causa (anti-objetivo): Tarefa 7.
- Critério de 500 corridas e +10 pontos percentuais: Tarefa 8.
- Pausas nos momentos-chave e velocidades de tempo: Tarefa 9.
- Mapa esquemático com perfil de altimetria e pontos: Tarefa 9.
- Nas corridas de teste, **todas** as 70 pessoas são simuladas em detalhe. A otimização "só a minha equipa e 3 rivais em detalhe, resto em bloco" fica para a fase 2, porque o protótipo precisa de provar o motor primeiro.
- Fora desta fase, por desenho: dados reais, plantel, calendário, épocas, finanças, mercado, despedimento, gravação, distribuição (EAS) e telemóvel final.
