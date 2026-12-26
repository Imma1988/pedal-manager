import { createRace, stepKm, isFinished } from '../engine';
import { aiOrders } from '../ai';
import { generateField } from '../field';
import { keyMoments, momentInfo, sampleClassic } from '../course';
import { raceField, raceSeed, courseOf, stageIndexOf, finishRace, finishStage } from '../game';

// Sessão de teste: junta o motor, as ordens da IA e as ordens do jogador. Sem React: testável em Node.
export const PLAYER_TEAM = 'T0';
const ATTACK_PAUSE_GAP_KM = 3;
const ATTACK_NEAR_SEC = 90; // só interessa parar por um ataque de quem está perto do meu líder

// `field` ({teams, riders}) permite jogar com o plantel de um jogo guardado (com forma/fadiga/moral);
// sem ele, gera-se um novo a partir de `fieldSeed`.
export function createSession({ seed = 1, fieldSeed = 1, course = sampleClassic, field: given, playerTeamId = PLAYER_TEAM } = {}) {
  const field = given ?? generateField(fieldSeed, playerTeamId);
  return {
    field,
    playerTeamId,
    state: createRace({ course, riders: field.riders, playerTeamId, seed }),
    player: { leader: 'seguir', gregarios: 'proteger', effort: 'normal' },
    moments: keyMoments(course),
    nextMoment: 0,
    paused: false,
    pauseText: null, // porque é que a corrida está em pausa (para o cabeçalho)
    lastAttackPauseKm: -Infinity,
    pauseRiderIds: [], // quem vai atacar, quando a pausa é por ataque
  };
}

export function setPlayer(session, patch) {
  session.player = { ...session.player, ...patch };
}

export function resume(session) {
  session.paused = false;
}

function playerOrders(session) {
  const riders = {};
  for (const r of session.state.riders) {
    if (r.teamId !== session.playerTeamId || r.finished) continue;
    if (r.role === 'lider') riders[r.id] = session.player.leader;
    else if (r.role === 'gregario') riders[r.id] = session.player.gregarios;
  }
  return { riders, teams: { [session.playerTeamId]: { effort: session.player.effort } } };
}

// Avança 1 km. Devolve os eventos novos. Pausa ao atingir um momento-chave.
export function tick(session) {
  if (session.paused) return [];
  const riders = {};
  const teams = {};
  const starting = []; // líderes rivais, perto do meu líder, que vão começar a atacar neste km
  const myLeader = session.state.riders.find((r) => r.teamId === session.playerTeamId && r.role === 'lider');
  for (const t of session.field.teams) {
    const o = t.id === session.playerTeamId ? playerOrders(session) : aiOrders(session.state, t.id);
    Object.assign(riders, o.riders);
    Object.assign(teams, o.teams);
    if (t.id === session.playerTeamId) continue;
    for (const [id, order] of Object.entries(o.riders ?? {})) {
      const r = session.state.riders.find((x) => x.id === id);
      if (order === 'atacar' && r && r.role === 'lider' && r.order !== 'atacar' && (!myLeader || Math.abs(r.timeSec - myLeader.timeSec) <= ATTACK_NEAR_SEC)) starting.push({ r, team: t.name });
    }
  }
  // Um líder rival vai atacar: pára ANTES de correr o km, com ele ainda no grupo, para dares ordens.
  // No máximo uma vez de 3 em 3 km, para não parar a cada km quando vários atacam em seguida.
  if (starting.length && session.state.km - session.lastAttackPauseKm >= ATTACK_PAUSE_GAP_KM) {
    const km = Math.round(session.state.km);
    const quem = starting.map(({ r, team }) => `${r.name} (${team})`);
    session.paused = true;
    session.lastAttackPauseKm = session.state.km;
    session.pauseRiderIds = starting.map(({ r }) => r.id);
    session.pauseText = starting.length === 1 ? `${starting[0].r.name} vai atacar` : `${starting.length} líderes vão atacar`;
    session.state.log.push({
      km,
      kind: 'momento',
      riderId: null,
      text: `Km ${km}: ${quem.join(' e ')} ${starting.length === 1 ? 'vai atacar' : 'vão atacar'}`,
      cause: 'A corrida parou: dá as tuas ordens',
    });
    return [];
  }
  const events = stepKm(session.state, { riders, teams });
  const next = session.moments[session.nextMoment];
  if (next !== undefined && session.state.km >= next) {
    const km = Math.round(session.state.km);
    session.nextMoment += 1;
    session.paused = true;
    session.pauseRiderIds = [];
    session.pauseText = 'Momento-chave: ordens';
    session.state.log.push({ km, kind: 'momento', riderId: null, text: `Km ${km}: ${momentInfo(session.state.course, next)}`, cause: 'A corrida parou: dá as tuas ordens' });
  }
  return events;
}

// Corre o resto da prova de uma vez, com as ordens atuais e sem parar nos momentos-chave. Devolve o estado final.
export function simulateRace(session) {
  let guard = 0;
  while (!isFinished(session.state)) {
    tick(session);
    if (session.paused) resume(session);
    if (++guard > 3000) throw new Error('a corrida não termina');
  }
  return session.state;
}

// Simula a etapa atual da volta `index` com as ordens por omissão e fecha-a. `lineup` só conta na 1.ª etapa.
export function simulateStage(game, index, lineup) {
  const si = stageIndexOf(game.calendar[index]);
  const s = createSession({ seed: raceSeed(game, index, si), course: courseOf(game, index, si), field: raceField(game, index, lineup, si), playerTeamId: game.playerTeamId });
  return finishStage(game, index, simulateRace(s));
}

// Simula o que falta da volta `index`.
export function simulateTour(game, index, lineup) {
  let g = game;
  let guard = 0;
  while (!g.calendar[index].done) {
    const next = simulateStage(g, index, lineup);
    if (next === g || ++guard > 20) throw new Error('a volta não avança');
    g = next;
  }
  return g;
}

// Simula a prova `index` inteira (clássica ou volta) e devolve o jogo.
export function simulateEntry(game, index, lineup) {
  if (game.calendar[index].stages) return simulateTour(game, index, lineup);
  const s = createSession({ seed: raceSeed(game, index), course: courseOf(game, index), field: raceField(game, index, lineup), playerTeamId: game.playerTeamId });
  return finishRace(game, index, simulateRace(s));
}
