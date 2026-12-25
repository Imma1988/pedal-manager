import { ATTRS } from './data/attributes';

// Regras financeiras do jogo. Puro, sem React. Unidade: "M€" de jogo; TODOS os valores são estimativas.
export const TRAINING_LEVELS = {
  basico: { label: 'Básico', cost: 0, rate: 0.7, carry: 0.6 },
  normal: { label: 'Normal', cost: 1.5, rate: 1, carry: 0.5 },
  intensivo: { label: 'Intensivo', cost: 3.5, rate: 1.4, carry: 0.4 },
};
const LEVEL_IDS = Object.keys(TRAINING_LEVELS);

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r2 = (v) => Math.round(v * 100) / 100;
const topAttr = (r) => Math.max(...ATTRS.map((a) => r.attrs[a]));

export const salaryOf = (rider) => r2(0.1 + 2.4 * clamp((topAttr(rider) - 55) / 44, 0, 1) ** 2);
export const payroll = (riders) => r2(riders.reduce((s, r) => s + salaryOf(r), 0));

export function teamStrength(riders) {
  const top = riders.map(topAttr).sort((a, b) => b - a).slice(0, 7);
  return top.reduce((s, x) => s + x, 0) / top.length;
}

// 1 = equipa mais forte; desempate por id.
export function strengthRanks(teams, riders) {
  const list = teams
    .map((t) => ({ id: t.id, s: teamStrength(riders.filter((r) => r.teamId === t.id)) }))
    .sort((a, b) => b.s - a.s || (a.id < b.id ? -1 : 1));
  return Object.fromEntries(list.map((t, i) => [t.id, i + 1]));
}

export const budgetForRank = (r) => r2(24 - 1.6 * (r - 1));

// Metade dos valores do passo 3: medido no passo 4, os prémios de uma UAE dominante enchiam a reserva sem limite.
const PRIZES = [1.0, 0.6, 0.4, 0.25, 0.2, 0.15, 0.12, 0.1, 0.08, 0.05];
export const prizeFor = (position) => PRIZES[position - 1] ?? 0;

// Dois objetivos por época, conforme a posição `k` da equipa na força (1–10).
export function makeObjectives(k) {
  const n = Math.min(10, k + 1);
  const top = { id: 'top', n, text: `Terminar no top ${n} da classificação de equipas` };
  if (k <= 2) return [top, { id: 'wins', n: 2, text: 'Ganhar pelo menos 2 provas' }];
  if (k <= 5) return [top, { id: 'wins', n: 1, text: 'Ganhar pelo menos 1 prova' }];
  return [top, { id: 'podium', n: 1, text: 'Pelo menos 1 pódio (top 3) de um ciclista teu' }];
}

export function evaluateObjectives(objectives, { teamRank, wins, podiums }) {
  const met = objectives.map((o) => (o.id === 'top' ? teamRank <= o.n : o.id === 'wins' ? wins >= o.n : podiums >= o.n));
  return { met, count: met.filter(Boolean).length };
}

const BUDGET_FACTOR = [0.85, 1, 1.15];
// O patrocinador não cresce sem limite: teto de 1,25× o orçamento da equipa mais forte e piso de 0,6× o da mais fraca (medido no passo 4).
const BUDGET_MAX = 30;
const BUDGET_MIN = 5.76;
export const nextBudget = (budget, count) => r2(clamp(budget * BUDGET_FACTOR[count], BUDGET_MIN, BUDGET_MAX));
export const nextReputation = (rep, count) => clamp(rep + [-20, -5, 10][count], 0, 100);
export const isDismissed = (rep) => rep <= 30;

export function affordableLevels(available) {
  return LEVEL_IDS.filter((id) => id === 'basico' || available - TRAINING_LEVELS[id].cost >= 0);
}

// Três propostas de outras equipas conforme a reputação; sempre pelo menos uma mais fraca (se existir).
export function coachOffers(teams, riders, currentTeamId, reputation) {
  const ranks = strengthRanks(teams, riders);
  const cur = ranks[currentTeamId];
  const others = teams.filter((t) => t.id !== currentTeamId).sort((a, b) => ranks[a.id] - ranks[b.id]);
  let pick;
  if (reputation >= 60) pick = others.slice(0, 3);
  else if (reputation >= 40) {
    const s = Math.floor((others.length - 3) / 2);
    pick = others.slice(s, s + 3);
  } else pick = others.slice(-3);
  if (!pick.some((t) => ranks[t.id] > cur)) {
    const weaker = others.filter((t) => ranks[t.id] > cur);
    if (weaker.length) pick = [...pick.slice(0, 2), weaker[0]];
  }
  return pick.map((t) => ({ teamId: t.id, name: t.name, rank: ranks[t.id], budget: budgetForRank(ranks[t.id]) }));
}
