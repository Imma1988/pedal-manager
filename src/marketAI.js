import { TYPES } from './data/attributes';
import { payroll, strengthRanks, budgetForRank } from './finance';
import { ageOf, roomOf, makeRookie, rngFor } from './progression';
import { nextFloat } from './rng';
import { FREE_TEAM, SQUAD_MAX, activeSquad, freePrice, marketPrice, isExpired, teamLeaderId, topAttr, squadProblems } from './market';

// Ronda de mercado das equipas rivais. Puro e determinístico (semente + época). Valores estimativas.
const ROSTER = 20; // plantel-alvo
const ROSTER_MIN = 18;
const ROSTER_MAX = 22;
const MAX_BUYS = 2;
const TARGET = { trep: 3, sprint: 2, clas: 3, rol: 3, greg: 4 };

const r2 = (v) => Math.round(v * 100) / 100;
const clone = (x) => JSON.parse(JSON.stringify(x));

const detach = (g, rider) => {
  const team = g.teams.find((t) => t.id === rider.teamId);
  if (team) team.riderIds = team.riderIds.filter((id) => id !== rider.id);
};
const attach = (g, rider, teamId) => {
  rider.teamId = teamId;
  g.teams.find((t) => t.id === teamId).riderIds.push(rider.id);
};

function release(g, rider) {
  detach(g, rider);
  rider.teamId = FREE_TEAM;
  delete rider.salaryMult;
}

// Move para os livres os ciclistas de `teamId` com contrato expirado.
export function releaseExpired(game, teamId) {
  const g = clone(game);
  for (const r of g.riders.filter((x) => x.teamId === teamId && isExpired(x, g.season))) release(g, r);
  return g;
}

// Liberta o menos valioso (nunca o líder, nunca se o plantel ficar inválido); devolve false se não houver quem libertar.
function releaseWorst(g, team) {
  const sq = activeSquad(g, team.id);
  const lead = teamLeaderId(sq);
  const worst = sq
    .filter((r) => r.id !== lead && !squadProblems(sq.filter((x) => x.id !== r.id)).filter((p) => !p.includes('mínimo')).length)
    .sort((a, b) => topAttr(a) - topAttr(b) || (a.id < b.id ? -1 : 1))[0];
  if (!worst) return false;
  release(g, worst);
  return true;
}

function needType(squad) {
  const count = Object.fromEntries(TYPES.map((t) => [t, squad.filter((r) => r.type === t).length]));
  if (count.rol + count.greg < 8) return count.rol < count.greg ? 'rol' : 'greg';
  return [...TYPES].sort((a, b) => TARGET[b] - count[b] - (TARGET[a] - count[a]))[0];
}

const byQuality = (a, b) => topAttr(b) - topAttr(a) || (a.id < b.id ? -1 : 1);

function fill(g, team, ctx) {
  const lacking = (sq) => sq.length < ROSTER || (sq.filter((r) => r.type === 'rol' || r.type === 'greg').length < 8 && sq.length < ROSTER_MAX);
  while (lacking(activeSquad(g, team.id))) {
    const squad = activeSquad(g, team.id);
    const type = needType(squad);
    const pick = g.riders
      .filter((r) => r.teamId === FREE_TEAM && r.type === type && freePrice(r, g.season) <= ctx.left(team.id))
      .sort(byQuality)[0];
    if (pick) {
      ctx.spend(team.id, freePrice(pick, g.season));
      attach(g, pick, team.id);
      pick.contractEnd = g.season + 1;
      continue;
    }
    const k = 10 + g.riders.filter((r) => r.id.startsWith(`${team.id}-N${g.season}-`)).length;
    const taken = new Set(g.riders.map((r) => r.name));
    const rookie = makeRookie(team, type, g.season, k, g.seed, taken);
    g.riders.push(rookie);
    team.riderIds.push(rookie.id);
  }
}

function buys(g, team, ctx, report, protectedIds, moved, maxBuys = MAX_BUYS) {
  for (let n = 0; n < maxBuys; n++) {
    const squad = activeSquad(g, team.id);
    if (squad.length >= ROSTER_MAX) return;
    const th = squad.map(topAttr).sort((a, b) => b - a)[6] ?? 0;
    let best = null;
    for (const seller of g.teams) {
      if (seller.id === team.id || seller.id === g.playerTeamId) continue;
      const sq = g.riders.filter((x) => x.teamId === seller.id); // inclui contratos por resolver: a vez dele ainda não chegou
      if (sq.length <= ROSTER_MIN) continue;
      const leader = teamLeaderId(sq);
      for (const r of sq) {
        if (r.id === leader || protectedIds.has(r.id) || moved.has(r.id) || isExpired(r, g.season) || topAttr(r) <= th + 2 || marketPrice(r, g.season) > ctx.left(team.id)) continue;
        if (squadProblems(sq.filter((x) => x.id !== r.id)).length) continue;
        if (!best || byQuality(r, best) < 0) best = r;
      }
    }
    if (!best) return;
    const price = marketPrice(best, g.season);
    const seller = g.teams.find((t) => t.id === best.teamId);
    detach(g, best);
    seller.reserve = r2((seller.reserve ?? 0) + price);
    ctx.spend(team.id, price);
    attach(g, best, team.id);
    best.contractEnd = g.season + 1;
    moved.add(best.id); // ninguém é transferido duas vezes na mesma ronda
    report.rivals.push({ name: best.name, from: seller.name, to: team.name, price });
  }
}

// `summer: true`: ronda curta de agosto, só compras (no máximo 1 por rival), sem resolver contratos nem completar plantéis.
// `g.movedIds` guarda quem já mudou de equipa no ano civil (inverno + verão): ninguém muda duas vezes.
export function rivalRound(game, { summer = false } = {}) {
  const g = clone(game);
  const report = { rivals: [] };
  const ranks = strengthRanks(g.teams, g.riders);
  // Ordem das rivais sorteada por época (determinística): quem vai primeiro escolhe primeiro e a ordem fixa por força distorcia o pelotão.
  const order = g.teams.filter((t) => t.id !== g.playerTeamId).map((t) => ({ t, k: nextFloat(rngFor(g.seed, g.season, t.id, 'ordem')) })).sort((a, b) => a.k - b.k).map((x) => x.t);
  const spent = {};
  // Líderes do início da ronda ficam protegidos durante toda a ronda, mesmo que uma contratação os destrone.
  const moved = new Set(summer ? game.movedIds ?? [] : []);
  const protectedIds = new Set(order.map((t) => teamLeaderId(g.riders.filter((r) => r.teamId === t.id))));
  const ctx = {
    left: (id) => r2(spent[id].avail - spent[id].used),
    spend: (id, v) => {
      spent[id].used = r2(spent[id].used + v);
    },
  };

  if (summer) {
    for (const team of order) {
      const income = budgetForRank(ranks[team.id]);
      spent[team.id] = { avail: r2(income - payroll(activeSquad(g, team.id)) + (team.reserve ?? 0)), used: 0 };
      buys(g, team, ctx, report, protectedIds, moved, 1);
      team.reserve = Math.max(0, ctx.left(team.id));
    }
    g.movedIds = [...moved];
    report.rivals.sort((a, b) => b.price - a.price);
    return { game: g, report };
  }
  for (const team of order) {
    const leader = teamLeaderId(g.riders.filter((r) => r.teamId === team.id));
    for (const r of g.riders.filter((x) => x.teamId === team.id && isExpired(x, g.season))) {
      const keep = r.id === leader || topAttr(r) >= 70 || (ageOf(g.season, r.born) <= 25 && roomOf(r) >= 8);
      if (keep) r.contractEnd = g.season + 1;
      else release(g, r);
    }
    const income = budgetForRank(ranks[team.id]);
    spent[team.id] = { avail: r2(income - payroll(activeSquad(g, team.id)) + (team.reserve ?? 0)), used: 0 };
    while (activeSquad(g, team.id).length > ROSTER && releaseWorst(g, team)) {
      // plantel acima do alvo: liberta os menos valiosos
    }
    fill(g, team, ctx);
    buys(g, team, ctx, report, protectedIds, moved);
    // Folha acima do orçamento: liberta o menos valioso até ao mínimo.
    while (activeSquad(g, team.id).length > ROSTER_MIN && payroll(activeSquad(g, team.id)) > income && releaseWorst(g, team)) {
      // continua
    }
    team.reserve = Math.max(0, ctx.left(team.id));
  }
  // Passagem final: quem vendeu volta a ter plantel completo.
  for (const team of order) {
    spent[team.id] = { avail: team.reserve ?? 0, used: 0 };
    fill(g, team, ctx);
    team.reserve = Math.max(0, ctx.left(team.id));
  }
  g.movedIds = [...moved];
  report.rivals.sort((a, b) => b.price - a.price);
  return { game: g, report };
}
