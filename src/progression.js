import { ATTRS, mainAttr, deriveAttrs } from './data/attributes';
import { rookieName, rookieNat } from './data/rookies';
import { createRngState, nextFloat } from './rng';

// Treino, idade e potencial dos ciclistas. Puro, determinístico, sem React. Todos os valores são estimativas a afinar.
export const BASE_RATE = 0.45; // pontos por prova no foco, com margem ≥ 10 e idade de auge
export const RACED_FACTOR = 0.5; // quem correu treina a metade
const DECLINING = ['montanha', 'sprint', 'resistencia'];

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const ageOf = (season, born) => 2026 + (season - 1) - born;

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}
export const rngFor = (...parts) => createRngState(hash(parts.join('|')));

function roomFor(age, f) {
  if (age <= 21) return 8 + Math.floor(f * 5);
  if (age <= 24) return 4 + Math.floor(f * 4);
  if (age <= 29) return Math.floor(f * 4);
  return 0;
}

// Acrescenta foco, frações, lesão, potencial (teto por atributo) e idade de reforma (35–40, escondida).
export function initProgress(rider, seed) {
  const rng = rngFor(seed, rider.id, 'init');
  const room = roomFor(ageOf(1, rider.born), nextFloat(rng));
  const reforma = 35 + Math.floor(nextFloat(rng) * 6);
  return {
    ...rider,
    foco: 'auto',
    frac: {},
    lesao: 0,
    potencial: Object.fromEntries(ATTRS.map((a) => [a, Math.min(99, rider.attrs[a] + room)])),
    reforma,
  };
}

export const roomOf = (rider) => Math.max(...ATTRS.map((a) => rider.potencial[a] - rider.attrs[a]));
export const potentialLabel = (rider) => {
  const r = roomOf(rider);
  return r >= 8 ? 'alto' : r >= 4 ? 'médio' : 'baixo';
};

export const focusAttr = (rider) => (rider.foco && rider.foco !== 'auto' ? rider.foco : mainAttr(rider.type));

function ageFactor(age) {
  if (age <= 23) return 1.5;
  if (age <= 29) return 1;
  if (age <= 33) return 0.4;
  return 0.15;
}

// Treino de uma prova. `raced`: se correu (treina a metade). Lesionado não treina.
export function trainRider(rider, season, raced, mult = 1) {
  if (rider.lesao > 0) return rider;
  const a = focusAttr(rider);
  const margem = rider.potencial[a] - rider.attrs[a];
  if (margem <= 0) return rider;
  const rate = BASE_RATE * ageFactor(ageOf(season, rider.born)) * Math.min(1, margem / 10) * (raced ? RACED_FACTOR : 1) * mult;
  const attrs = { ...rider.attrs };
  let frac = (rider.frac[a] ?? 0) + rate;
  while (frac >= 1 && attrs[a] < Math.min(99, rider.potencial[a])) {
    attrs[a] += 1;
    frac -= 1;
  }
  if (attrs[a] >= rider.potencial[a]) frac = 0;
  return { ...rider, attrs, frac: { ...rider.frac, [a]: frac } };
}

// Declínio por idade (aplicado na "Nova época"): montanha, sprint e resistência.
export function ageRider(rider, season, seed) {
  const age = ageOf(season, rider.born);
  if (age < 30) return rider;
  const rng = rngFor(seed, rider.id, season, 'age');
  const attrs = { ...rider.attrs };
  for (const a of DECLINING) {
    let loss = 0;
    if (age <= 33) loss = nextFloat(rng) < 0.5 ? 1 : 0;
    else loss = 1 + (nextFloat(rng) < 0.3 ? 1 : 0);
    attrs[a] = clamp(attrs[a] - loss, 30, 99);
  }
  return { ...rider, attrs };
}

export const INJURY_CHANCE = 0.08;

// Lesões de uma prova: cada `queda` do relato pode lesionar quem caiu (1 a 3 provas de paragem).
export function injuriesFromLog(log, seed) {
  const out = [];
  const seen = new Set();
  for (const e of log) {
    if (e.kind !== 'queda' || !e.riderId || seen.has(e.riderId)) continue;
    seen.add(e.riderId);
    const rng = rngFor(seed, e.riderId, 'lesao');
    if (nextFloat(rng) < INJURY_CHANCE) out.push({ riderId: e.riderId, races: 1 + Math.floor(nextFloat(rng) * 3) });
  }
  return out;
}

// Jovem fictício (19–21 anos, escalão baixo, margem 8–12) para a equipa `team`, que entra na época `season`.
export function makeRookie(team, type, season, k, seed, takenNames = new Set()) {
  const rng = rngFor(seed, team.id, season, k, 'rookie');
  const age = 19 + Math.floor(nextFloat(rng) * 3);
  let name = rookieName(rng);
  for (let i = 0; takenNames.has(name) && i < 30; i++) name = rookieName(rng);
  if (takenNames.has(name)) name = `${name} ${season}${k}`;
  const nat = rookieNat(rng);
  const room = 8 + Math.floor(nextFloat(rng) * 5);
  const attrs = deriveAttrs(type, 4);
  return {
    id: `${team.id}-N${season}-${k}`,
    teamId: team.id,
    name,
    nat,
    born: 2026 + (season - 1) - age,
    type,
    attrs,
    forma: 70,
    fadiga: 0,
    moral: 50,
    foco: 'auto',
    frac: {},
    lesao: 0,
    potencial: Object.fromEntries(ATTRS.map((a) => [a, Math.min(99, attrs[a] + room)])),
    reforma: 35 + Math.floor(nextFloat(rng) * 6),
    contractEnd: season + 2,
  };
}

// Reforma quem, na época `game.season`, tem idade ≥ idade de reforma; entra um jovem do mesmo tipo na mesma equipa.
export function retireAndReplace(game) {
  const g = JSON.parse(JSON.stringify(game));
  const leaving = g.riders.filter((r) => ageOf(g.season, r.born) >= r.reforma);
  const taken = new Set([...g.riders, ...g.retired].map((r) => r.name));
  const report = { retired: [], rookies: [] };
  const counters = {};
  for (const r of leaving) {
    const team = g.teams.find((t) => t.id === r.teamId);
    if (!team) {
      // Ciclista livre: reforma-se sem reposição.
      g.retired.push({ id: r.id, name: r.name, teamId: r.teamId, born: r.born, type: r.type });
      g.riders = g.riders.filter((x) => x.id !== r.id);
      continue;
    }
    const k = (counters[team.id] = (counters[team.id] ?? -1) + 1);
    const rookie = makeRookie(team, r.type, g.season, k, g.seed, taken);
    taken.add(rookie.name);
    g.retired.push({ id: r.id, name: r.name, teamId: r.teamId, born: r.born, type: r.type });
    g.riders = g.riders.filter((x) => x.id !== r.id).concat(rookie);
    team.riderIds = team.riderIds.filter((id) => id !== r.id).concat(rookie.id);
    report.retired.push({ id: r.id, name: r.name, teamId: r.teamId });
    report.rookies.push({ id: rookie.id, name: rookie.name, teamId: rookie.teamId, type: rookie.type });
  }
  return { game: g, report };
}
