import { TEAMS2026, buildRiders } from './data/teams2026';
import { suggestLineup, validLineup, assignRoles } from './lineup';
import { initProgress, trainRider, ageRider, injuriesFromLog, retireAndReplace } from './progression';
import { ATTRS } from './data/attributes';
import { COURSES2026, courseById } from './courses2026';
import { results } from './engine';

// Lógica da época: estado do jogo num único objeto JSON. Sem React; tudo puro (nenhuma função muta os argumentos).
export const GAME_VERSION = 3;
export const PLAYER_TEAM_ID = 'T0';
export const POINTS = [25, 20, 16, 13, 11, 9, 7, 5, 3, 1];
// Fadiga nova = fadiga antiga × carry + perSpent × desgaste da corrida (`spent` do motor, ~60–150 por prova); nunca passa de max.
// Com estes valores a fadiga média estabiliza perto de 45 e a dos mais castigados perto de 60.
export const FATIGUE = { carry: 0.5, perSpent: 0.2, max: 80 };

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const clone = (x) => JSON.parse(JSON.stringify(x));

export function startGame(seed) {
  const riders = buildRiders().map((r) => initProgress({ ...r, forma: 70, fadiga: 0, moral: 50 }, seed));
  return {
    version: GAME_VERSION,
    seed,
    season: 1,
    playerTeamId: PLAYER_TEAM_ID,
    teams: TEAMS2026.map((t) => ({ id: t.id, name: t.name, riderIds: riders.filter((r) => r.teamId === t.id).map((r) => r.id) })),
    riders,
    retired: [],
    calendar: COURSES2026.map((c) => ({ courseId: c.id, done: false, result: null })),
  };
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
  if (!game.calendar[index] || game.calendar[index].done) return game;
  const g = clone(game);
  const spent = new Map(raceState.riders.map((r) => [r.id, r.spent ?? 0]));
  for (const r of g.riders) {
    r.fadiga = clamp(Math.round(r.fadiga * FATIGUE.carry + FATIGUE.perSpent * (spent.get(r.id) ?? 0)), 0, FATIGUE.max);
  }
  // Lesões: as que já havia descem uma prova; depois as quedas desta prova; depois o treino (quem correu treina a metade).
  const raced = new Set(raceState.riders.map((r) => r.id));
  for (const r of g.riders) if (r.lesao > 0) r.lesao -= 1;
  const injuries = injuriesFromLog(raceState.log ?? [], raceSeed(game, index)).filter((x) => raced.has(x.riderId));
  for (const x of injuries) g.riders.find((r) => r.id === x.riderId).lesao = x.races;
  const gains = [];
  g.riders = g.riders.map((r) => {
    const t = trainRider(r, g.season, raced.has(r.id));
    for (const a of ATTRS) if (t.attrs[a] > r.attrs[a]) gains.push({ riderId: r.id, attr: a, from: r.attrs[a], to: t.attrs[a] });
    return t;
  });
  g.calendar[index].done = true;
  g.calendar[index].result = {
    positions: results(raceState).map((p) => ({ riderId: p.riderId, teamId: p.teamId, position: p.position, timeSec: p.timeSec })),
    progress: { gains, injuries },
  };
  return g;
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

export function newSeason(game) {
  let g = clone(game);
  g.season += 1;
  g.calendar = g.calendar.map((c) => ({ courseId: c.courseId, done: false, result: null }));
  g.riders = g.riders.map((r) => ({ ...ageRider(r, g.season, g.seed), fadiga: 0, lesao: 0 }));
  const out = retireAndReplace(g);
  g = out.game;
  g.report = out.report;
  return g;
}
