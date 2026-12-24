import { createRace, stepKm } from '../engine';
import { aiOrders } from '../ai';
import { generateField } from '../field';
import { keyMoments, momentInfo, sampleClassic } from '../course';

// Sessão de teste: junta o motor, as ordens da IA e as ordens do jogador. Sem React: testável em Node.
export const PLAYER_TEAM = 'T0';

export function createSession({ seed = 1, fieldSeed = 1, course = sampleClassic } = {}) {
  const field = generateField(fieldSeed, PLAYER_TEAM);
  return {
    field,
    state: createRace({ course, riders: field.riders, playerTeamId: PLAYER_TEAM, seed }),
    player: { leader: 'seguir', gregarios: 'proteger', effort: 'normal' },
    moments: keyMoments(course),
    nextMoment: 0,
    paused: false,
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
    if (r.teamId !== PLAYER_TEAM || r.finished) continue;
    if (r.role === 'lider') riders[r.id] = session.player.leader;
    else if (r.role === 'gregario') riders[r.id] = session.player.gregarios;
  }
  return { riders, teams: { [PLAYER_TEAM]: { effort: session.player.effort } } };
}

// Avança 1 km. Devolve os eventos novos. Pausa ao atingir um momento-chave.
export function tick(session) {
  if (session.paused) return [];
  const riders = {};
  const teams = {};
  for (const t of session.field.teams) {
    const o = t.id === PLAYER_TEAM ? playerOrders(session) : aiOrders(session.state, t.id);
    Object.assign(riders, o.riders);
    Object.assign(teams, o.teams);
  }
  const events = stepKm(session.state, { riders, teams });
  const next = session.moments[session.nextMoment];
  if (next !== undefined && session.state.km >= next) {
    session.nextMoment += 1;
    session.paused = true;
    const km = Math.round(session.state.km);
    session.state.log.push({ km, kind: 'momento', riderId: null, text: `Km ${km}: ${momentInfo(session.state.course, next)}`, cause: 'A corrida parou: dá as tuas ordens' });
  }
  return events;
}
