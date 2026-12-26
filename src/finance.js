import { ATTRS } from './data/attributes';
import { COURSES2026 } from './courses2026';
import { STAGE_RACES } from './stageRaces';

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
// Salário pedido (`salaryOf`) e salário realmente acordado (`wageOf`: a oferta aceite na negociação, 1 se nunca houve).
export const wageOf = (rider) => r2(salaryOf(rider) * (rider.salaryMult ?? 1));
export const payroll = (riders) => r2(riders.reduce((s, r) => s + wageOf(r), 0));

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
// Reserva com que cada equipa começa o jogo: as mais fracas têm mais folga para reforçar (3 M€ a 7,5 M€). Valor de jogo.
export const startReserveForRank = (r) => r2(3 + 0.5 * (r - 1));

// Metade dos valores do passo 3: medido no passo 4, os prémios de uma UAE dominante enchiam a reserva sem limite.
// O calendário tem 21 provas (eram 8): os prémios por prova escalam com 8/N para a reserva ao fim da época ficar como estava calibrada.
const RACE_COUNT = COURSES2026.length + STAGE_RACES.length; // clássicas e voltas (cada volta conta como uma prova)
const RACES_SCALE = RACE_COUNT / 8;
const PRIZES = [1.0, 0.6, 0.4, 0.25, 0.2, 0.15, 0.12, 0.1, 0.08, 0.05];
export const prizeFor = (position) => ((PRIZES[position - 1] ?? 0) / RACES_SCALE);

// Níveis de objetivo: cada nível multiplica os ganhos e as perdas base e dá um bónus em M€ se for cumprido. Estimativas.
export const OBJECTIVE_LEVELS = ['seguro', 'normal', 'ambicioso'];
export const LEVEL_EFFECT = {
  seguro: { gain: 0.6, loss: 0.6, bonus: 0.5 },
  normal: { gain: 1, loss: 1, bonus: 1.5 },
  ambicioso: { gain: 1.6, loss: 1.3, bonus: 3.5 },
};
const BASE = { rep: 5, budget: 0.075, failRep: 10 }; // por objetivo cumprido/falhado, no nível normal
const levelOf = (l) => (OBJECTIVE_LEVELS.includes(l) ? l : 'normal');

const NRACES = RACE_COUNT;
const sc = (n) => Math.max(1, Math.round(n * RACES_SCALE)); // contagens de objetivos escalam com o nº de provas
const wins = (base) => { const n = sc(base); return { id: 'wins', n, text: `Ganhar pelo menos ${n} ${n === 1 ? 'prova' : 'provas'} (de ${NRACES})` }; };
const podiumN = sc(1);
const podium = { id: 'podium', n: podiumN, text: `Pelo menos ${podiumN} ${podiumN === 1 ? 'pódio' : 'pódios'} (top 3) de ciclistas teus, em ${NRACES} provas` };
const top5N = sc(1);
const top5 = { id: 'top5', n: top5N, text: `Pelo menos ${top5N} ${top5N === 1 ? 'resultado' : 'resultados'} de ciclistas teus no top 5 de uma prova (são ${NRACES} provas)` };

// Dois objetivos por época, conforme a posição `k` da equipa na força (1–10) e o nível escolhido para cada um.
export function makeObjectives(k, levels = {}) {
  const lt = levelOf(levels.top);
  const lr = levelOf(levels.result);
  const n = Math.min(10, k + 1);
  const nTop = lt === 'seguro' ? Math.min(10, n + 2) : lt === 'ambicioso' ? Math.max(1, n - 1) : n;
  const top = { id: 'top', n: nTop, text: `Terminar no top ${nTop} da classificação de equipas` };
  let result;
  if (k <= 2) result = wins({ seguro: 1, normal: 2, ambicioso: 3 }[lr]);
  else if (k <= 5) result = { seguro: podium, normal: wins(1), ambicioso: wins(2) }[lr];
  else result = { seguro: top5, normal: podium, ambicioso: wins(1) }[lr];
  return [
    { ...top, level: lt, slot: 'top' },
    { ...result, level: lr, slot: 'result' },
  ];
}

const effectOf = (level) => {
  const e = LEVEL_EFFECT[levelOf(level)];
  return {
    metRep: Math.round(BASE.rep * e.gain),
    metBudget: r2(BASE.budget * e.gain * 10000) / 10000,
    metBonus: e.bonus,
    failRep: -Math.round(BASE.failRep * e.loss),
    failBudget: -(r2(BASE.budget * e.loss * 10000) / 10000),
  };
};

// As 3 opções de cada objetivo para a pré-época, com o efeito já calculado.
export function objectiveOptions(k) {
  const pick = (slot) => OBJECTIVE_LEVELS.map((level) => {
    const o = makeObjectives(k, { top: 'normal', result: 'normal', [slot]: level }).find((x) => x.slot === slot);
    return { ...o, effect: effectOf(level) };
  });
  return { top: pick('top'), result: pick('result') };
}

export function evaluateObjectives(objectives, { teamRank, wins: w, podiums, top5: t5 = 0 }) {
  const met = objectives.map((o) => (o.id === 'top' ? teamRank <= o.n : o.id === 'wins' ? w >= o.n : o.id === 'top5' ? t5 >= o.n : podiums >= o.n));
  return { met, count: met.filter(Boolean).length };
}

// Efeitos de um balanço de época: reputação (soma), fator do orçamento e bónus em M€ (só dos cumpridos).
export function objectiveEffects(objectives, met) {
  let reputation = 0;
  let budget = 0;
  let bonus = 0;
  objectives.forEach((o, i) => {
    const e = effectOf(o.level);
    if (met[i]) {
      reputation += e.metRep;
      budget += e.metBudget;
      bonus += e.metBonus;
    } else {
      reputation += e.failRep;
      budget += e.failBudget;
    }
  });
  return { reputation, budgetFactor: 1 + budget, bonus: r2(bonus) };
}

const BUDGET_FACTOR = [0.85, 1, 1.15];
// O patrocinador não cresce sem limite: teto de 1,25× o orçamento da equipa mais forte e piso de 0,6× o da mais fraca (medido no passo 4).
const BUDGET_MAX = 30;
const BUDGET_MIN = 5.76;
export const applyBudgetFactor = (budget, factor) => r2(clamp(budget * factor, BUDGET_MIN, BUDGET_MAX));
export const applyReputation = (rep, delta) => clamp(Math.round(rep + delta), 0, 100);
export const nextBudget = (budget, count) => applyBudgetFactor(budget, BUDGET_FACTOR[count]);
export const nextReputation = (rep, count) => applyReputation(rep, [-20, -5, 10][count]);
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
