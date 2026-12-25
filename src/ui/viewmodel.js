import { standings, currentRace, playerSuggestion, POINTS } from '../game';
import { raceScore, suggestLineup, LINEUP_SIZE } from '../lineup';
import { SPECIALTY, TYPES } from '../data/attributes';
import { courseById } from '../courses2026';
import { keyMoments, momentInfo } from '../course';

// Modelos de vista: funções puras que preparam os dados de cada ecrã (testáveis em Node, sem React).

const teamName = (game) => Object.fromEntries(game.teams.map((t) => [t.id, t.name]));

export function dashboardModel(game) {
  const st = standings(game);
  const race = currentRace(game);
  const mineIdx = st.teams.findIndex((t) => t.teamId === game.playerTeamId);
  const rows = st.teams.map((t, i) => ({ rank: i + 1, teamId: t.teamId, name: t.name, points: t.points, mine: t.teamId === game.playerTeamId }));
  const names = teamName(game);
  return {
    season: game.season,
    nextRace: race ? { id: race.course.id, name: race.course.name, km: race.course.totalKm, course: race.course, index: race.index, total: game.calendar.length } : null,
    myTeam: { rank: mineIdx + 1, points: st.teams[mineIdx].points, name: st.teams[mineIdx].name },
    teamTable: rows.filter((r, i) => i < 5 || r.mine),
    riderTable: st.riders.slice(0, 5).map((r, i) => ({ rank: i + 1, name: r.name, teamName: names[r.teamId], points: r.points, mine: r.teamId === game.playerTeamId })),
  };
}

export function resultModel(game, index) {
  const entry = game.calendar[index];
  const course = courseById(entry.courseId);
  const names = teamName(game);
  const riders = new Map(game.riders.map((r) => [r.id, r]));
  const pointsOf = (pos) => POINTS[pos - 1] ?? 0;
  const rows = entry.result.positions.map((p) => ({
    position: p.position,
    name: riders.get(p.riderId).name,
    teamName: names[p.teamId],
    points: pointsOf(p.position),
    mine: p.teamId === game.playerTeamId,
    timeSec: p.timeSec,
  }));
  const winner = entry.result.positions[0].timeSec;
  return {
    raceName: course.name,
    km: course.totalKm,
    winnerTimeSec: winner,
    top10: rows.slice(0, 10),
    mine: rows.filter((r) => r.mine).map((r) => ({ position: r.position, name: r.name, points: r.points, gapSec: r.timeSec - winner })),
  };
}

export function seasonEndModel(game) {
  const st = standings(game);
  const names = teamName(game);
  const myRank = st.teams.findIndex((t) => t.teamId === game.playerTeamId) + 1;
  return {
    season: game.season,
    champion: { name: st.teams[0].name, points: st.teams[0].points },
    myRank,
    myPoints: st.teams[myRank - 1].points,
    teamTable: st.teams.map((t, i) => ({ rank: i + 1, name: t.name, points: t.points, mine: t.teamId === game.playerTeamId })),
    riderTop: st.riders.slice(0, 3).map((r, i) => ({ rank: i + 1, name: r.name, teamName: names[r.teamId], points: r.points, wins: r.wins })),
  };
}

// Resumo antes da corrida: números do percurso, momentos-chave e favoritos rivais.
// Favoritos: os líderes que cada equipa rival convocaria para esta prova (melhor pontuação para a prova).
export function briefingModel(game, index) {
  const course = courseById(game.calendar[index].courseId);
  const climbs = course.segments.filter((s) => s.type === 'subida').length;
  const paves = course.segments.filter((s) => s.type === 'pave');
  const paveKm = paves.reduce((sum, s) => sum + s.km, 0);
  const names = teamName(game);
  const favourites = game.teams
    .filter((t) => t.id !== game.playerTeamId)
    .map((t) => {
      const pool = game.riders.filter((r) => r.teamId === t.id);
      const leader = pool.find((r) => r.id === suggestLineup(pool, course).leaderId);
      return { name: leader.name, teamName: names[t.id], score: raceScore(leader, course) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ name, teamName: tn }) => ({ name, teamName: tn }));
  const moments = keyMoments(course).map((km) => ({ km, text: momentInfo(course, km) }));
  return {
    name: course.name,
    km: course.totalKm,
    index,
    total: game.calendar.length,
    course,
    facts: { climbs, paveKm, paveSectors: paves.length },
    moments,
    favourites,
  };
}

// Convocatória: o plantel do jogador agrupado por especialidade, com a escolha atual.
// `selection` = { riderIds: string[], leaderId: string | null }.
export function lineupModel(game, index, selection) {
  const course = courseById(game.calendar[index].courseId);
  const chosen = new Set(selection.riderIds);
  const pool = game.riders.filter((r) => r.teamId === game.playerTeamId);
  const groups = TYPES.map((type) => ({
    type,
    label: SPECIALTY[type],
    riders: pool
      .filter((r) => r.type === type)
      .sort((a, b) => raceScore(b, course) - raceScore(a, course) || (a.id < b.id ? -1 : 1))
      .map((r) => ({ id: r.id, name: r.name, born: r.born, nat: r.nat, forma: r.forma, fadiga: r.fadiga, selected: chosen.has(r.id), leader: selection.leaderId === r.id })),
  })).filter((g) => g.riders.length > 0);
  return {
    raceName: course.name,
    index,
    size: LINEUP_SIZE,
    chosen: chosen.size,
    leaderId: selection.leaderId,
    canStart: chosen.size === LINEUP_SIZE && !!selection.leaderId && chosen.has(selection.leaderId),
    groups,
  };
}

export const initialSelection = (game, index) => playerSuggestion(game, index);

// Tocar num ciclista escolhe-o ou retira-o (o 8.º é ignorado; retirar o líder limpa o líder).
export function toggleSelection(selection, riderId) {
  if (selection.riderIds.includes(riderId)) {
    return { riderIds: selection.riderIds.filter((id) => id !== riderId), leaderId: selection.leaderId === riderId ? null : selection.leaderId };
  }
  if (selection.riderIds.length >= LINEUP_SIZE) return selection;
  return { ...selection, riderIds: [...selection.riderIds, riderId] };
}

// Marca o líder (escolhe-o também, se houver espaço).
export function setLeader(selection, riderId) {
  if (selection.riderIds.includes(riderId)) return { ...selection, leaderId: riderId };
  if (selection.riderIds.length >= LINEUP_SIZE) return selection;
  return { riderIds: [...selection.riderIds, riderId], leaderId: riderId };
}
