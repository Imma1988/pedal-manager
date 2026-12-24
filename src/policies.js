import { createRace, stepKm, isFinished, results } from './engine';
import { aiOrders } from './ai';
import { generateField } from './field';
import { sampleClassic, lastClimb } from './course';

// Políticas de ordens da equipa do jogador, usadas para medir se as ordens contam.
const mine = (state, role) => state.riders.filter((r) => r.teamId === state.playerTeamId && r.role === role);

export const nonePolicy = () => ({});

// Poupa até à última subida; daí até à meta o líder ataca com esforço alto.
export function goodPolicy(state) {
  const climb = lastClimb(state.course);
  const start = climb ? climb.start : state.course.totalKm;
  const riders = {};
  for (const r of mine(state, 'gregario')) riders[r.id] = 'proteger';
  for (const r of mine(state, 'lider')) riders[r.id] = state.km < start ? 'seguir' : 'atacar';
  const effort = state.km < start ? 'baixa' : 'alta';
  return { riders, teams: { [state.playerTeamId]: { effort } } };
}

// Gasta-se cedo: ataque do líder e fuga de todos os gregários desde o km 20, esforço alto.
export function badPolicy(state) {
  if (state.km < 20) return {};
  const riders = {};
  for (const r of mine(state, 'gregario')) riders[r.id] = 'fuga';
  for (const r of mine(state, 'lider')) riders[r.id] = 'atacar';
  return { riders, teams: { [state.playerTeamId]: { effort: 'alta' } } };
}

// Corre n corridas (campo fixo, semente baseSeed+i) e mede o líder do jogador.
export function runBatch({ policy, n, baseSeed, leaderRank = 3, condition = {}, fields = 5 }) {
  const pool = [];
  for (let f = 1; f <= fields; f++) {
    const field = generateField(f, 'T0', { leaderRank });
    field.riders = field.riders.map((r) => (r.teamId === 'T0' && r.role === 'lider' ? { ...r, ...condition } : r));
    pool.push(field);
  }
  let wins = 0;
  let positions = 0;
  for (let i = 0; i < n; i++) {
    const field = pool[i % pool.length];
    const state = createRace({ course: sampleClassic, riders: field.riders, playerTeamId: 'T0', seed: baseSeed + i });
    while (!isFinished(state)) {
      const riders = {};
      const teams = {};
      for (const t of field.teams) {
        const o = t.id === state.playerTeamId ? policy(state) : aiOrders(state, t.id);
        Object.assign(riders, o.riders);
        Object.assign(teams, o.teams);
      }
      stepKm(state, { riders, teams });
    }
    const leader = state.riders.find((r) => r.teamId === 'T0' && r.role === 'lider');
    const pos = results(state).find((x) => x.riderId === leader.id).position;
    if (pos === 1) wins++;
    positions += pos;
  }
  return { winRate: wins / n, avgPosition: positions / n };
}
