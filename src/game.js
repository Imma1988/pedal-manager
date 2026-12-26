import { TEAMS2026, buildRiders } from './data/teams2026';
import { suggestLineup, validLineup, assignRoles } from './lineup';
import { initProgress, trainRider, ageRider, injuriesFromLog, retireAndReplace } from './progression';
import { ATTRS } from './data/attributes';
import { TRAINING_LEVELS, payroll, strengthRanks, budgetForRank, startReserveForRank, prizeFor, makeObjectives, evaluateObjectives, objectiveEffects, applyBudgetFactor, applyReputation, isDismissed, affordableLevels, coachOffers } from './finance';
import { activeSquad, contractYears, squadProblems } from './market';
import { rivalRound, releaseExpired } from './marketAI';
import { COURSES2026, courseById } from './courses2026';
import { results } from './engine';
import { raceDate, WINDOWS, yearOf, daysBetween } from './calendar';
import { restDays, afterRace, INJURY_DAYS_PER_RACE } from './condition';

// Lógica da época: estado do jogo num único objeto JSON. Sem React; tudo puro (nenhuma função muta os argumentos).
export const GAME_VERSION = 7;
export const PLAYER_TEAM_ID = 'T0';
export const POINTS = [25, 20, 16, 13, 11, 9, 7, 5, 3, 1];
// Fadiga nova = fadiga antiga × carry + perSpent × desgaste da corrida (`spent` do motor, ~60–150 por prova); nunca passa de max.
// Com estes valores a fadiga média estabiliza perto de 45 e a dos mais castigados perto de 60.
export const FATIGUE = { carry: 0.5, perSpent: 0.2, max: 80 };

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const clone = (x) => JSON.parse(JSON.stringify(x));

export function startGame(seed, teamId = PLAYER_TEAM_ID) {
  const team = TEAMS2026.some((t) => t.id === teamId) ? teamId : PLAYER_TEAM_ID;
  const riders = buildRiders().map((r) => ({ ...initProgress({ ...r, forma: 70, fadiga: 0, moral: 50 }, seed), contractEnd: contractYears(seed, r.id) }));
  const rank = strengthRanks(TEAMS2026, riders)[team];
  return {
    version: GAME_VERSION,
    seed,
    season: 1,
    date: `${yearOf(1)}-01-01`,
    playerTeamId: team,
    teams: TEAMS2026.map((t) => ({ id: t.id, name: t.name, riderIds: riders.filter((r) => r.teamId === t.id).map((r) => r.id), reserve: 0 })),
    riders,
    pendingMoves: [],
    marketReport: null,
    summer: { open: false, moves: 0 },
    retired: [],
    finance: {
      budget: budgetForRank(rank),
      reserve: startReserveForRank(rank),
      level: 'normal',
      reputation: 70,
      objectives: makeObjectives(rank),
      preseason: true,
      dismissed: false,
      offers: [],
      deficitCovered: false,
      wins: 0,
      podiums: 0,
      top5: 0,
      seasonPrize: 0,
      lastSeason: null,
    },
    calendar: COURSES2026.map((c) => ({ courseId: c.id, date: raceDate(c.id, yearOf(1)), done: false, result: null })),
  };
}


// Orçamento disponível para a época: reserva + orçamento − salários do plantel do jogador.
export const availableBudget = (game) => Math.round((game.finance.reserve + game.finance.budget - payroll(activeSquad(game))) * 100) / 100;

// Pré-época: escolhe o nível de treino e paga salários e treino. Só uma vez por época e só níveis acessíveis.
export function startSeason(game, level, objectiveLevels = {}) {
  const f = game.finance;
  if (!f.preseason || !TRAINING_LEVELS[level]) return game;
  const available = availableBudget(game);
  if (!affordableLevels(available).includes(level)) return game;
  if (squadProblems(activeSquad(game)).length) return game;
  const left = Math.round((available - TRAINING_LEVELS[level].cost) * 100) / 100;
  const released = game.riders.filter((r) => r.teamId === game.playerTeamId && !activeSquad(game).includes(r));
  let g = releaseExpired(game, game.playerTeamId);
  // O mercado das rivais só começa na época 2: na época 1 valem os plantéis reais.
  const out = g.season > 1 ? rivalRound(g) : { game: g, report: { rivals: [] } };
  g = out.game;
  const mine = [...(game.pendingMoves ?? []), ...released.map((r) => ({ kind: 'free', name: r.name, price: 0 }))];
  g.marketReport = { mine, rivals: out.report.rivals.slice(0, 5) };
  g.pendingMoves = [];
  const rank = strengthRanks(game.teams, game.riders)[game.playerTeamId];
  g.finance = { ...g.finance, level, preseason: false, reserve: Math.max(0, left), deficitCovered: left < 0, wins: 0, podiums: 0, top5: 0, seasonPrize: 0, objectives: makeObjectives(rank, objectiveLevels) };
  return g;
}

export function raceSeed(game, index) {
  return game.seed * 1000 + (game.season - 1) * 100 + index + 1;
}

export function currentRace(game) {
  const index = game.calendar.findIndex((c) => !c.done);
  if (index < 0) return null;
  return { index, course: courseById(game.calendar[index].courseId), seed: raceSeed(game, index) };
}

const squad = (game, teamId) => game.riders.filter((r) => r.teamId === teamId);
const courseAt = (game, index) => courseById(game.calendar[index].courseId);

// Convocatória sugerida para a equipa do jogador na prova `index`.
export function playerSuggestion(game, index) {
  return suggestLineup(squad(game, game.playerTeamId), courseAt(game, index));
}

// Campo da prova `index`: 7 ciclistas por equipa com papéis. O jogador usa `playerLineup` se for válida
// (senão a sugestão); as outras equipas escolhem pela prova e pela condição.
export function raceField(game, index, playerLineup) {
  const course = courseAt(game, index);
  const riders = [];
  const teams = [];
  for (const t of game.teams) {
    const pool = squad(game, t.id);
    const lineup = t.id === game.playerTeamId && validLineup(pool, playerLineup) ? playerLineup : suggestLineup(pool, course);
    const chosen = assignRoles(pool, lineup);
    riders.push(...chosen);
    teams.push({ id: t.id, name: t.name, riderIds: chosen.map((r) => r.id) });
  }
  return { teams, riders };
}

export function isSeasonOver(game) {
  return game.calendar.every((c) => c.done);
}

// Regista o resultado da prova `index` e passa o desgaste da corrida a fadiga (de todos os ciclistas).
export function finishRace(game, index, raceState) {
  if (!game.calendar[index] || game.calendar[index].done || game.finance.preseason) return game;
  const g = clone(game);
  const lvl = TRAINING_LEVELS[g.finance.level];
  const spent = new Map(raceState.riders.map((r) => [r.id, r.spent ?? 0]));
  const raced = new Set(raceState.riders.map((r) => r.id));
  const positions = results(raceState).map((p) => ({ riderId: p.riderId, teamId: p.teamId, position: p.position, timeSec: p.timeSec }));
  const posOf = new Map(positions.map((p) => [p.riderId, p.position]));
  // Dias desde a prova anterior: recuperação, forma, moral e lesões (em dias); depois o efeito desta corrida.
  const days = Math.max(0, daysBetween(g.date, g.calendar[index].date));
  g.riders = g.riders.map((r) => {
    const mine = r.teamId === g.playerTeamId;
    const rested = restDays(r, days, { carry: mine ? lvl.carry : FATIGUE.carry });
    return afterRace(rested, { spent: spent.get(r.id) ?? 0, position: posOf.get(r.id) ?? null, raced: raced.has(r.id) });
  });
  g.date = g.calendar[index].date;
  // Lesões novas desta prova (em dias); depois o treino (quem correu treina a metade).
  const injuries = injuriesFromLog(raceState.log ?? [], raceSeed(game, index)).filter((x) => raced.has(x.riderId));
  for (const x of injuries) g.riders.find((r) => r.id === x.riderId).lesao = x.races * INJURY_DAYS_PER_RACE;
  const gains = [];
  g.riders = g.riders.map((r) => {
    const t = trainRider(r, g.season, raced.has(r.id), r.teamId === g.playerTeamId ? lvl.rate : 1);
    for (const a of ATTRS) if (t.attrs[a] > r.attrs[a]) gains.push({ riderId: r.id, attr: a, from: r.attrs[a], to: t.attrs[a] });
    return t;
  });
  const mine = positions.filter((p) => p.teamId === g.playerTeamId);
  const prize = Math.round(mine.reduce((sum, p) => sum + prizeFor(p.position), 0) * 100) / 100;
  g.finance.reserve = Math.round((g.finance.reserve + prize) * 100) / 100;
  g.finance.seasonPrize = Math.round((g.finance.seasonPrize + prize) * 100) / 100;
  if (mine.some((p) => p.position === 1)) g.finance.wins += 1;
  if (mine.some((p) => p.position <= 3)) g.finance.podiums += 1;
  if (mine.some((p) => p.position <= 5)) g.finance.top5 = (g.finance.top5 ?? 0) + 1;
  g.calendar[index].done = true;
  g.calendar[index].result = { positions, progress: { gains, injuries }, prize };
  // Janela de verão: abre com a prova de 1 de agosto (as rivais fazem uma ronda curta) e fecha com a prova seguinte.
  // A janela abre depois da última prova até 1 de agosto (a seguinte é já depois): em 2026 é San Sebastián (1 ago), em 2027 (31 jul) também.
  const dia1 = `${g.calendar[index].date.slice(0, 4)}-${WINDOWS.summer.from}`;
  const seguinte = g.calendar[index + 1];
  if (g.calendar[index].date <= dia1 && seguinte && seguinte.date > dia1) {
    const out = rivalRound({ ...g, summer: { open: true, moves: 0 } }, { summer: true });
    out.game.summer = { open: true, moves: 0 };
    out.game.refused = [];
    out.game.summerReport = out.report.rivals.slice(0, 5);
    return out.game;
  }
  return closeSummer(g);
}

// Fecha a janela de verão (a 16 de agosto já não se mexe no plantel); o ecrã da corrida chama-a ao começar a prova.
export function closeSummer(game) {
  if (!game.summer?.open) return game;
  return { ...game, summer: { open: false, moves: game.summer.moves } };
}

const byPoints = (a, b) => b.points - a.points || b.wins - a.wins || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

// Ciclistas em atividade e reformados (os resultados antigos continuam a referir-se a eles).
export const allRiders = (game) => [...game.riders, ...(game.retired ?? [])];

export function standings(game) {
  const riders = new Map(allRiders(game).map((r) => [r.id, { riderId: r.id, name: r.name, teamId: r.teamId, points: 0, wins: 0 }]));
  const teams = new Map(game.teams.map((t) => [t.id, { teamId: t.id, name: t.name, points: 0, wins: 0 }]));
  for (const c of game.calendar) {
    if (!c.done) continue;
    for (const p of c.result.positions) {
      if (p.position > POINTS.length) continue;
      const pts = POINTS[p.position - 1];
      const r = riders.get(p.riderId);
      const t = teams.get(p.teamId);
      r.points += pts;
      t.points += pts;
      if (p.position === 1) {
        r.wins += 1;
        t.wins += 1;
      }
    }
  }
  return { teams: [...teams.values()].sort(byPoints), riders: [...riders.values()].sort(byPoints) };
}

// Balanço da época para o patrocinador (sem mudar o jogo): objetivos cumpridos, reputação e orçamento seguintes.
export function previewSeasonEnd(game) {
  const f = game.finance;
  const teamRank = standings(game).teams.findIndex((t) => t.teamId === game.playerTeamId) + 1;
  const { met, count } = evaluateObjectives(f.objectives, { teamRank, wins: f.wins, podiums: f.podiums, top5: f.top5 ?? 0 });
  const effects = objectiveEffects(f.objectives, met);
  const reputationAfter = applyReputation(f.reputation, effects.reputation);
  return {
    objectives: f.objectives.map((o, i) => ({ text: o.text, level: o.level ?? 'normal', met: met[i] })),
    count,
    teamRank,
    reputationBefore: f.reputation,
    reputationAfter,
    budgetBefore: f.budget,
    budgetAfter: applyBudgetFactor(f.budget, effects.budgetFactor),
    bonus: effects.bonus,
    effects,
    prize: f.seasonPrize,
    dismissed: isDismissed(reputationAfter),
  };
}

export function newSeason(game) {
  const prev = previewSeasonEnd(game);
  let g = clone(game);
  g.season += 1;
  g.date = `${yearOf(g.season)}-01-01`;
  g.calendar = g.calendar.map((c) => ({ courseId: c.courseId, date: raceDate(c.courseId, yearOf(g.season)), done: false, result: null }));
  g.summer = { open: false, moves: 0 };
  g.refused = [];
  g.riders = g.riders.map((r) => ({ ...ageRider(r, g.season, g.seed), fadiga: 0, lesao: 0 }));
  const out = retireAndReplace(g);
  g = out.game;
  g.report = out.report;
  const rank = strengthRanks(g.teams, g.riders)[g.playerTeamId];
  g.finance = {
    ...g.finance,
    budget: prev.budgetAfter,
    reserve: Math.round((g.finance.reserve + prev.bonus) * 100) / 100,
    reputation: prev.reputationAfter,
    objectives: makeObjectives(rank),
    preseason: true,
    dismissed: prev.dismissed,
    offers: prev.dismissed ? coachOffers(g.teams, g.riders, g.playerTeamId, prev.reputationAfter) : [],
    deficitCovered: false,
    wins: 0,
    podiums: 0,
    top5: 0,
    seasonPrize: 0,
    lastSeason: { bonus: prev.bonus, count: prev.count, objectives: prev.objectives, reputationBefore: prev.reputationBefore, reputationAfter: prev.reputationAfter, budgetBefore: prev.budgetBefore, budgetAfter: prev.budgetAfter, prize: prev.prize },
  };
  return g;
}

// Depois de despedido: aceita uma das propostas e passa a gerir essa equipa.
export function acceptOffer(game, teamId) {
  const offer = game.finance.dismissed ? game.finance.offers.find((o) => o.teamId === teamId) : null;
  if (!offer) return game;
  const g = clone(game);
  g.playerTeamId = teamId;
  const rank = strengthRanks(g.teams, g.riders)[teamId];
  g.finance = { ...g.finance, budget: offer.budget, reserve: 0, reputation: 50, dismissed: false, offers: [], preseason: true, objectives: makeObjectives(rank), deficitCovered: false };
  g.pendingMoves = [];
  return g;
}
