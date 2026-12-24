import { lastClimb } from './course';

// Ordens simples das equipas rivais, calculadas só a partir do estado da corrida.
const score = (r) => r.attrs.montanha + r.attrs.classicas;
const mean = (r) => Object.values(r.attrs).reduce((a, b) => a + b, 0) / 6;

// Número pseudo-aleatório em [0,1) que depende só da semente da corrida e de uma chave (a IA continua a ser função pura do estado).
function roll(seed, key) {
  let h = 2166136261 ^ (Number(seed) || 0);
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

const MIN_ENERGY = 25; // sem energia ninguém aguenta uma fuga

// Fugas e contra-ataques da IA, decididos pela semente: até 2 tentativas por equipa, em qualquer ponto até 25 km antes da última subida
// (com mais probabilidade cedo), 1 ou 2 ciclistas, sobretudo gregários (raramente o sprinter ou um líder que não é o favorito).
// Mais um contra-ataque ocasional de um líder a meio da prova. Devolve { id: 'fuga' | 'atacar' } para este km.
function plannedBreaks(state, team, teamId, climb, bestTeamId) {
  const seed = state.seed;
  const out = {};
  const gregarios = team.filter((r) => r.role === 'gregario').sort((a, b) => mean(a) - mean(b));
  const sprinter = team.find((r) => r.role === 'sprinter');
  const leader = team.find((r) => r.role === 'lider');
  const latest = Math.max(10, climb - 60);
  for (let a = 0; a < 2; a++) {
    if (roll(seed, `${teamId}|tenta${a}`) >= (a === 0 ? 0.85 : 0.5)) continue;
    const start = 2 + Math.floor(roll(seed, `${teamId}|sai${a}`) ** 1.5 * (latest - 2));
    const length = 12 + Math.floor(roll(seed, `${teamId}|dura${a}`) * 33);
    if (state.km < start || state.km >= Math.min(start + length, latest)) continue;
    const n = roll(seed, `${teamId}|n${a}`) < 0.5 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const u = roll(seed, `${teamId}|quem${a}${i}`);
      let r = gregarios.length ? gregarios[(a * 2 + i) % gregarios.length] : null;
      if (u < 0.04 && sprinter) r = sprinter;
      else if (u < 0.07 && leader && teamId !== bestTeamId) r = leader;
      if (r && r.energy >= MIN_ENERGY) out[r.id] = r.role === 'gregario' ? 'fuga' : 'atacar'; // líderes e sprinters só têm a ordem "atacar"
    }
  }
  if (leader && roll(seed, `${teamId}|contra`) < 0.05) {
    const start = 50 + Math.floor(roll(seed, `${teamId}|contraSai`) * Math.max(1, climb - 80));
    const length = 8 + Math.floor(roll(seed, `${teamId}|contraDura`) * 8);
    if (state.km >= start && state.km < start + length && state.km < latest && leader.energy >= 60) out[leader.id] = 'atacar';
  }
  return out;
}

export function aiOrders(state, teamId) {
  const team = state.riders.filter((r) => r.teamId === teamId && !r.finished);
  if (team.length === 0) return {};
  const last = lastClimb(state.course);
  const climb = last ? last.start : state.course.totalKm;
  const climbEnd = last ? last.end : state.course.totalKm;
  const best = state.riders.filter((r) => r.role === 'lider').sort((a, b) => score(b) - score(a))[0];
  const riders = {};

  const planned = plannedBreaks(state, team, teamId, climb, best?.teamId);
  const gregarios = team.filter((r) => r.role === 'gregario');
  for (const r of gregarios) riders[r.id] = best && best.teamId === teamId && state.km < climb - 5 ? 'controlar' : 'proteger';
  Object.assign(riders, Object.fromEntries(Object.entries(planned).filter(([id]) => id !== team.find((r) => r.role === 'lider')?.id)));

  const leader = team.find((r) => r.role === 'lider');
  if (leader && planned[leader.id]) riders[leader.id] = planned[leader.id];
  else if (leader) riders[leader.id] = state.km >= climb && state.km < climbEnd && leader.energy >= 50 ? 'atacar' : 'seguir';
  return { riders };
}
