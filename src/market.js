import { ATTRS } from './data/attributes';
import { salaryOf, payroll, strengthRanks } from './finance';
import { ageOf, roomOf, rngFor } from './progression';
import { nextFloat } from './rng';

// Contratos, preços e operações de mercado do jogador. Puro, sem React. Valores em "M€" de jogo; TODOS são estimativas.
export const FREE_TEAM = 'FREE';
export const SQUAD_MIN = 16;
export const SQUAD_MAX = 24;
const SELLER_MIN = 18; // uma rival nunca fica com menos do que isto por uma venda ao jogador

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r2 = (v) => Math.round(v * 100) / 100;
const clone = (x) => JSON.parse(JSON.stringify(x));

export const topAttr = (r) => Math.max(...ATTRS.map((a) => r.attrs[a]));

export function contractYears(seed, riderId) {
  return 1 + Math.floor(nextFloat(rngFor(seed, riderId, 'contrato')) * 3);
}

const ageFactor = (age) => (age <= 21 ? 1.5 : age <= 23 ? 1.3 : age <= 29 ? 1 : age <= 32 ? 0.7 : 0.4);

export function marketPrice(rider, season) {
  const potential = 1 + 0.4 * clamp(roomOf(rider) / 15, 0, 1);
  return r2(3 * salaryOf(rider) * ageFactor(ageOf(season, rider.born)) * potential);
}
export const freePrice = (rider, season) => r2(0.9 * marketPrice(rider, season));
export const saleValue = (rider, season) => r2(0.8 * marketPrice(rider, season));

export const isExpired = (rider, season) => rider.contractEnd !== undefined && rider.contractEnd < season;

export const activeSquad = (game, teamId = game.playerTeamId) => game.riders.filter((r) => r.teamId === teamId && !isExpired(r, game.season));

export function teamLeaderId(riders) {
  return [...riders].sort((a, b) => topAttr(b) - topAttr(a) || (a.id < b.id ? -1 : 1))[0].id;
}

export function squadProblems(riders) {
  const out = [];
  if (riders.length < SQUAD_MIN) out.push(`O plantel tem ${riders.length} ciclistas; o mínimo é ${SQUAD_MIN}.`);
  if (riders.length > SQUAD_MAX) out.push(`O plantel tem ${riders.length} ciclistas; o máximo é ${SQUAD_MAX}.`);
  const support = riders.filter((r) => r.type === 'rol' || r.type === 'greg').length;
  if (support < 8) out.push(`Precisas de pelo menos 8 roladores ou gregários (tens ${support}).`);
  return out;
}

export const marketBudget = (game) => r2(game.finance.reserve + game.finance.budget - payroll(activeSquad(game)));

export const SUMMER_MOVES = 2; // compras + vendas do jogador na janela de verão (estimativa de jogo)
const winterOpen = (game) => game.finance.preseason && !game.finance.dismissed;
export const summerOpen = (game) => !!game.summer?.open && !game.finance.preseason && !game.finance.dismissed;
const open = (game) => winterOpen(game) || summerOpen(game);
// Em agosto o jogador só pode fazer 2 compras/vendas (renovar não conta: não há contratos por renovar).
const summerFull = (game) => summerOpen(game) && game.summer.moves >= SUMMER_MOVES;
const countSummer = (g) => {
  if (summerOpen(g)) g.summer = { ...g.summer, moves: g.summer.moves + 1 };
};
const move = (g, kind, name, price) => {
  g.pendingMoves = [...(g.pendingMoves ?? []), { kind, name, price }];
};

export function buyRider(game, riderId, years = 2) {
  if (!open(game) || summerFull(game) || ![1, 2, 3].includes(years)) return game;
  const rider = game.riders.find((r) => r.id === riderId);
  if (!rider || rider.teamId === game.playerTeamId) return game;
  const fromFree = rider.teamId === FREE_TEAM;
  // A rival ainda não resolveu os contratos a acabar (isso acontece quando começa a época): conta o plantel inteiro.
  const sellerSquad = fromFree ? null : game.riders.filter((r) => r.teamId === rider.teamId);
  if (!fromFree && (rider.id === teamLeaderId(sellerSquad) || sellerSquad.length <= SELLER_MIN || isExpired(rider, game.season))) return game;
  const price = fromFree ? freePrice(rider, game.season) : marketPrice(rider, game.season);
  if (game.finance.reserve < price || activeSquad(game).length >= SQUAD_MAX) return game;
  const g = clone(game);
  g.finance.reserve = r2(g.finance.reserve - price);
  if (marketBudget(g) < 0) return game;
  if (!fromFree) {
    const seller = g.teams.find((t) => t.id === rider.teamId);
    seller.riderIds = seller.riderIds.filter((id) => id !== riderId);
    seller.reserve = r2((seller.reserve ?? 0) + price);
  }
  g.teams.find((t) => t.id === g.playerTeamId).riderIds.push(riderId);
  const bought = g.riders.find((r) => r.id === riderId);
  bought.teamId = g.playerTeamId;
  bought.contractEnd = g.season + years - 1;
  move(g, 'in', bought.name, price);
  countSummer(g);
  return g;
}

export function sellRider(game, riderId) {
  if (!open(game) || summerFull(game)) return game;
  const squad = activeSquad(game);
  const rider = squad.find((r) => r.id === riderId);
  if (!rider || squadProblems(squad.filter((r) => r.id !== riderId)).length) return game;
  const value = saleValue(rider, game.season);
  const g = clone(game);
  g.finance.reserve = r2(g.finance.reserve + value);
  const team = g.teams.find((t) => t.id === g.playerTeamId);
  team.riderIds = team.riderIds.filter((id) => id !== riderId);
  const sold = g.riders.find((r) => r.id === riderId);
  sold.teamId = FREE_TEAM;
  delete sold.salaryMult;
  move(g, 'out', rider.name, value);
  countSummer(g);
  return g;
}

export function renewRider(game, riderId, years) {
  if (!open(game) || ![1, 2, 3].includes(years)) return game;
  const rider = game.riders.find((r) => r.id === riderId);
  if (!rider || rider.teamId !== game.playerTeamId || !isExpired(rider, game.season)) return game;
  const g = clone(game);
  g.riders.find((r) => r.id === riderId).contractEnd = g.season + years - 1;
  if (marketBudget(g) < 0) return game;
  move(g, 'renew', rider.name, 0);
  return g;
}

// Renova todos os expirados do jogador que couberem no orçamento (para testes e para o modo automático).
export function renewAll(game, years = 2) {
  let g = game;
  for (const r of game.riders.filter((x) => x.teamId === game.playerTeamId && isExpired(x, game.season))) g = renewRider(g, r.id, years);
  return g;
}

// ---------------------------------------------------------------------------------------------------------------------
// Negociação (versão simples): o ciclista pede o salário de mercado; o jogador oferece menos, o pedido ou mais, e o ciclista
// aceita ou recusa. Probabilidades e pesos são ESTIMATIVAS DE JOGO. A recusa bloqueia esse ciclista até ao fim da janela.
// ---------------------------------------------------------------------------------------------------------------------
export const OFFERS = [
  { id: 'baixa', mult: 0.9, label: 'Baixa (−10 %)' },
  { id: 'pedido', mult: 1, label: 'O pedido' },
  { id: 'alta', mult: 1.15, label: 'Alta (+15 %)' },
];
const offerOf = (id) => OFFERS.find((o) => o.id === id) ?? OFFERS[1];

// Probabilidade de aceitar (0,05–0,95), sem sorte: moral, atração da tua equipa (pesa mais nos melhores), oferta e situação.
export function acceptChance(game, riderId, offerId = 'pedido', kind = 'buy', rankGiven = null) {
  const rider = game.riders.find((r) => r.id === riderId);
  if (!rider) return 0;
  const rank = rankGiven ?? strengthRanks(game.teams, game.riders)[game.playerTeamId] ?? 5;
  const appeal = (5.5 - rank) / 4.5; // 1 = a equipa mais forte, −1 = a mais fraca
  const quality = clamp((topAttr(rider) - 65) / 25, 0, 1);
  let p = 0.55;
  p += 0.25 * ((rider.moral ?? 50) - 50) / 50;
  p += (0.1 + 0.2 * quality) * appeal;
  p += (offerOf(offerId).mult - 1) * 2;
  p += kind === 'renew' ? 0.1 : kind === 'buy' && rider.teamId !== FREE_TEAM ? -0.05 : 0;
  return clamp(r2(p), 0.05, 0.95);
}
export const chanceLabel = (p) => (p >= 0.7 ? 'Provável' : p >= 0.4 ? 'Incerto' : 'Improvável');

const refusedHere = (game, riderId) => (game.refused ?? []).includes(riderId);
const roll = (game, riderId) => nextFloat(rngFor(game.seed, game.season, game.date, riderId, 'negociacao'));
function decide(game, riderId, offerId, kind, apply) {
  const rider = game.riders.find((r) => r.id === riderId);
  if (refusedHere(game, riderId)) return { game, accepted: false, chance: 0, reason: `${rider?.name ?? 'O ciclista'} já recusou nesta janela.` };
  const done = apply(game);
  if (done === game) return { game, accepted: false, chance: 0, reason: 'Indisponível (reserva, plantel ou contrato).' };
  const mult = offerOf(offerId).mult;
  const withWage = clone(done);
  withWage.riders.find((r) => r.id === riderId).salaryMult = mult;
  if (marketBudget(withWage) < 0) return { game, accepted: false, chance: 0, reason: 'Sem orçamento para esse salário.' };
  const chance = acceptChance(game, riderId, offerId, kind);
  if (roll(game, riderId) < chance) return { game: withWage, accepted: true, chance, reason: null };
  const g = clone(game);
  g.refused = [...(g.refused ?? []), riderId];
  return { game: g, accepted: false, chance, reason: `${rider.name} recusou a proposta.` };
}

export const negotiateBuy = (game, riderId, offerId = 'pedido', years = 2) => decide(game, riderId, offerId, 'buy', (g) => buyRider(g, riderId, years));
export const negotiateRenew = (game, riderId, years = 2, offerId = 'pedido') => decide(game, riderId, offerId, 'renew', (g) => renewRider(g, riderId, years));
