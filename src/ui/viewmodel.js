import { standings, currentRace, playerSuggestion, allRiders, availableBudget, previewSeasonEnd, raceField, courseOf, stageIndexOf, POINTS } from '../game';
import { TRAINING_LEVELS, affordableLevels, payroll, strengthRanks, salaryOf, budgetForRank, startReserveForRank, objectiveOptions } from '../finance';
import { OFFERS, acceptChance, chanceLabel, FREE_TEAM, SQUAD_MIN, SQUAD_MAX, SUMMER_MOVES, summerOpen, activeSquad, buyRider, sellRider, freePrice, marketPrice, saleValue, isExpired, squadProblems, teamLeaderId, topAttr } from '../market';
import { raceScore, suggestLineup, LINEUP_SIZE } from '../lineup';
import { SPECIALTY, TYPES, ATTRS } from '../data/attributes';
import { ageOf, focusAttr, potentialLabel } from '../progression';
import { isAvailable } from '../lineup';

const ATTR_LABEL = { montanha: 'montanha', contrarrelogio: 'contrarrelógio', sprint: 'sprint', classicas: 'clássicas', resistencia: 'resistência', descida: 'descida' };
import { courseById } from '../courses2026';
import { stageRaceById, generalClassification, STAGE_POINTS } from '../stageRaces';
import { daysBetween } from '../calendar';
import { keyMoments, momentInfo } from '../course';

// Modelos de vista: funções puras que preparam os dados de cada ecrã (testáveis em Node, sem React).

// Prova do calendário: percurso (numa volta, o da etapa atual), nome e km totais (numa volta, a soma das etapas).
function entryInfo(game, index) {
  const entry = game.calendar[index];
  if (!entry.stages) { const course = courseById(entry.courseId); return { entry, course, name: course.name, km: course.totalKm, stage: null }; }
  const race = stageRaceById(entry.courseId);
  const si = stageIndexOf(entry);
  const stages = race.stages.map((c, i) => ({ index: i, name: c.name.replace(/^[^:]*: /, ''), km: c.totalKm, kind: c.stageKind, ttt: !!c.ttt, done: entry.stages[i].done, date: dateLabel(entry.stages[i].date) }));
  return { entry, course: race.stages[si], name: race.name, km: Math.round(race.stages.reduce((sum, c) => sum + c.totalKm, 0)), stage: { index: si, count: race.stages.length, stages } };
}

const teamName = (game) => Object.fromEntries(game.teams.map((t) => [t.id, t.name]));

function financeBrief(game, teamRank) {
  const f = game.finance;
  const progress = (o) => (o.id === 'top' ? `agora ${teamRank}.º` : o.id === 'wins' ? `${f.wins} ${f.wins === 1 ? 'vitória' : 'vitórias'}` : o.id === 'top5' ? `${f.top5 ?? 0} no top 5` : `${f.podiums} ${f.podiums === 1 ? 'pódio' : 'pódios'}`);
  // Cumprido de forma definitiva: as contagens de vitórias, pódios e top 5 só sobem. A classificação de equipas decide-se no fim da época.
  const met = (o) => (o.id === 'wins' ? f.wins >= o.n : o.id === 'podium' ? f.podiums >= o.n : o.id === 'top5' ? (f.top5 ?? 0) >= o.n : false);
  return { budget: f.budget, reserve: f.reserve, reputation: f.reputation, objectives: f.objectives.map((o) => ({ text: o.text, level: o.level ?? 'normal', progress: progress(o), met: met(o) })) };
}

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
// '2026-03-21' → '21 mar 2026'; o mês por extenso para os cabeçalhos do calendário.
export const monthOf = (iso) => MONTHS[+iso.slice(5, 7) - 1];
export const dateLabel = (iso) => `${+iso.slice(8, 10)} ${monthOf(iso).slice(0, 3)} ${iso.slice(0, 4)}`;

const raceDay = (game, race) => (race.stage ? game.calendar[race.index].stages[race.stage.index].date : game.calendar[race.index].date);

// Resumo da convocatória no painel. Numa volta já iniciada a convocatória está fixa: mostra quem ainda segue em prova.
function prepOf(game, race, selection) {
  if (!race) return null;
  if (race.stage && race.stage.index > 0) {
    const mine = raceField(game, race.index, undefined, race.stage.index).riders.filter((r) => r.teamId === game.playerTeamId);
    return { chosen: mine.length, size: LINEUP_SIZE, leaderName: mine.find((r) => r.role === 'lider')?.name ?? null, canStart: true, canRace: mine.length > 0, fixed: true, followers: mine.map((r) => r.name) };
  }
  const m = lineupModel(game, race.index, selection ?? initialSelection(game, race.index));
  const leader = m.groups.flatMap((g) => g.riders).find((r) => r.id === m.leaderId);
  return { chosen: m.chosen, size: m.size, leaderName: leader?.name ?? null, canStart: m.canStart, canRace: m.canStart, fixed: false, followers: [] };
}

// Último resultado: a prova (ou etapa) mais recente já corrida.
function lastResultOf(game) {
  for (let i = game.calendar.length - 1; i >= 0; i--) {
    const e = game.calendar[i];
    if (!e.stages) {
      if (!e.done) continue;
      const m = resultModel(game, i);
      return { kind: 'race', index: i, stage: null, raceName: m.raceName, best: m.mine[0] ? { position: m.mine[0].position, name: m.mine[0].name } : null, prize: e.result.prize ?? null };
    }
    if (e.done) {
      const m = resultModel(game, i);
      return { kind: 'tour', index: i, stage: null, raceName: m.raceName, best: m.mine[0] ? { position: m.mine[0].position, name: m.mine[0].name } : null, prize: e.result.prize ?? null };
    }
    const si = e.stages.map((x) => x.done).lastIndexOf(true);
    if (si >= 0) {
      const m = stageResultModel(game, i, si);
      return { kind: 'stage', index: i, stage: si, raceName: m.raceName, best: m.myStage ? { position: m.myStage.position, name: m.myStage.name } : null, prize: m.prize ?? null };
    }
  }
  return null;
}

export function dashboardModel(game, selection) {
  const st = standings(game);
  const race = currentRace(game);
  const mineIdx = st.teams.findIndex((t) => t.teamId === game.playerTeamId);
  const rows = st.teams.map((t, i) => ({ rank: i + 1, teamId: t.teamId, name: t.name, points: t.points, mine: t.teamId === game.playerTeamId }));
  const names = teamName(game);
  const prep = prepOf(game, race, selection);
  const injured = game.riders.filter((r) => r.teamId === game.playerTeamId && !isAvailable(r)).length;
  const attention = [];
  if (injured > 0) attention.push({ id: 'injured', text: `${injured} ${injured === 1 ? 'lesionado' : 'lesionados'} no plantel`, target: 'plantel' });
  if (prep && !prep.fixed && !prep.canStart) attention.push({ id: 'lineup', text: prep.chosen < prep.size ? `Convocatória incompleta: ${prep.chosen} de ${prep.size}` : 'Convocatória sem líder: marca quem lidera', target: 'lineup' });
  return {
    season: game.season,
    today: dateLabel(game.date),
    nextRace: race ? { stage: race.stage ? { index: race.stage.index, count: race.stage.count } : null, id: race.course.id, name: race.course.name, km: race.course.totalKm, course: race.course, index: race.index, total: game.calendar.length, date: dateLabel(raceDay(game, race)), daysTo: Math.max(0, daysBetween(game.date, raceDay(game, race))), prep } : null,
    report: game.report && game.calendar.every((c) => !c.done) ? seasonReport(game, names) : null,
    finance: financeBrief(game, mineIdx + 1),
    marketReport: game.marketReport ?? null,
    hasInjured: game.riders.filter((r) => r.teamId === game.playerTeamId && !isAvailable(r)).length,
    myTeam: { rank: mineIdx + 1, points: st.teams[mineIdx].points, name: st.teams[mineIdx].name },
    attention,
    lastResult: lastResultOf(game),
    teamTable: rows.filter((r, i) => i < 5 || r.mine),
    riderTable: st.riders.slice(0, 5).map((r, i) => ({ rank: i + 1, name: r.name, teamName: names[r.teamId], points: r.points, mine: r.teamId === game.playerTeamId })),
  };
}

export function resultModel(game, index) {
  const { entry, name: raceName, km } = entryInfo(game, index);
  const names = teamName(game);
  const riders = new Map(allRiders(game).map((r) => [r.id, r]));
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
    raceName,
    km,
    isTour: !!entry.stages,
    winnerTimeSec: winner,
    top10: rows.slice(0, 10),
    mine: rows.filter((r) => r.mine).map((r) => ({ position: r.position, name: r.name, points: r.points, gapSec: r.timeSec - winner })),
    progress: {
      gains: (entry.result.progress?.gains ?? []).filter((x) => riders.get(x.riderId)?.teamId === game.playerTeamId).map((x) => ({ name: riders.get(x.riderId).name, attrLabel: ATTR_LABEL[x.attr], from: x.from, to: x.to })),
      injuries: (entry.result.progress?.injuries ?? []).filter((x) => riders.get(x.riderId)?.teamId === game.playerTeamId).map((x) => ({ name: riders.get(x.riderId).name, races: x.races })),
    },
  };
}

function seasonReport(game, names) {
  const rep = game.report ?? { retired: [], rookies: [] };
  const mine = (x) => x.teamId === game.playerTeamId;
  return {
    retired: rep.retired.filter(mine).map((x) => ({ name: x.name, teamName: names[x.teamId] })),
    rookies: rep.rookies.filter(mine).map((x) => ({ name: x.name, teamName: names[x.teamId], typeLabel: SPECIALTY[x.type] })),
    othersRetired: rep.retired.filter((x) => !mine(x)).length,
  };
}

function seasonFinance(game) {
  const p = previewSeasonEnd(game);
  return { objectives: p.objectives, count: p.count, reputationBefore: p.reputationBefore, reputationAfter: p.reputationAfter, budgetNext: p.budgetAfter, prize: p.prize, bonus: p.bonus, dismissed: p.dismissed };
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
    report: seasonReport(game, names),
    finance: seasonFinance(game),
    riderTop: st.riders.slice(0, 3).map((r, i) => ({ rank: i + 1, name: r.name, teamName: names[r.teamId], points: r.points, wins: r.wins })),
  };
}

// Nota de proveniência dos dados do percurso (spec do calendário anual): oficial, secundária e campos estimados.
function dataNoteOf(course) {
  const base = course.fonte === 'secundária' ? 'Percurso baseado em fontes secundárias (a organização ainda não publicou o detalhe de 2026).' : 'Percurso baseado nos dados oficiais da organização.';
  const est = course.estimatedFields?.length ? ` Estimado no jogo: ${course.estimatedFields.join('; ')}.` : '';
  return base + est;
}

// Resumo antes da corrida: números do percurso, momentos-chave e favoritos rivais.
// Favoritos: os líderes que cada equipa rival convocaria para esta prova (melhor pontuação para a prova).
export function briefingModel(game, index) {
  const { course, name: raceName, stage } = entryInfo(game, index);
  const climbs = course.segments.filter((s) => s.type === 'subida').length;
  const paves = course.segments.filter((s) => s.type === 'pave');
  const paveKm = paves.reduce((sum, s) => sum + s.km, 0);
  const names = teamName(game);
  const inTour = !!(stage && game.calendar[index].lineups);
  const field = inTour ? raceField(game, index, undefined, stage.index) : null;
  const favourites = game.teams
    .filter((t) => t.id !== game.playerTeamId)
    .map((t) => {
      const pool = game.riders.filter((r) => r.teamId === t.id);
      // Volta em curso: o líder vem da convocatória já fixada (sem os que abandonaram).
      const leader = inTour ? field.riders.find((r) => r.teamId === t.id && r.role === 'lider') : pool.find((r) => r.id === suggestLineup(pool, course).leaderId);
      return { name: leader.name, teamName: names[t.id], score: raceScore(leader, course) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ name, teamName: tn }) => ({ name, teamName: tn }));
  const moments = keyMoments(course).map((km) => ({ km, text: momentInfo(course, km) }));
  return {
    name: stage ? `${raceName}, etapa ${stage.index + 1} de ${stage.count}` : course.name,
    stageRace: stage,
    km: course.totalKm,
    dateLabel: dateLabel(stage ? game.calendar[index].stages[stage.index].date : game.calendar[index].date),
    dataNote: dataNoteOf(course),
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
  const { course, name: raceName } = entryInfo(game, index);
  const chosen = new Set(selection.riderIds);
  const pool = game.riders.filter((r) => r.teamId === game.playerTeamId);
  const groups = TYPES.map((type) => ({
    type,
    label: SPECIALTY[type],
    riders: pool
      .filter((r) => r.type === type)
      .sort((a, b) => raceScore(b, course) - raceScore(a, course) || (a.id < b.id ? -1 : 1))
      .map((r) => ({ id: r.id, name: r.name, born: r.born, nat: r.nat, forma: r.forma, fadiga: r.fadiga, selected: chosen.has(r.id), leader: selection.leaderId === r.id, injured: r.lesao ?? 0, selectable: isAvailable(r) })),
  })).filter((g) => g.riders.length > 0);
  return {
    raceName,
    index,
    size: LINEUP_SIZE,
    chosen: chosen.size,
    leaderId: selection.leaderId,
    canStart: chosen.size === LINEUP_SIZE && !!selection.leaderId && chosen.has(selection.leaderId),
    groups,
  };
}

export const initialSelection = (game, index) => playerSuggestion(game, index);

// Rascunho da convocatória: só vale para a mesma prova da mesma época; senão volta a sugestão.
// Também é recusado se algum escolhido já não é do plantel ou está indisponível (venda, lesão, outro jogo).
export const draftFor = (draft, game, index) => {
  const ok = draft && draft.season === game.season && draft.index === index
    && draft.selection.riderIds.every((id) => game.riders.some((r) => r.id === id && r.teamId === game.playerTeamId && isAvailable(r)));
  return ok ? draft.selection : initialSelection(game, index);
};

// Tocar num ciclista escolhe-o ou retira-o (o 8.º é ignorado; retirar o líder limpa o líder).
export function toggleSelection(selection, riderId, blocked = new Set()) {
  if (blocked.has(riderId) && !selection.riderIds.includes(riderId)) return selection;
  if (selection.riderIds.includes(riderId)) {
    return { riderIds: selection.riderIds.filter((id) => id !== riderId), leaderId: selection.leaderId === riderId ? null : selection.leaderId };
  }
  if (selection.riderIds.length >= LINEUP_SIZE) return selection;
  return { ...selection, riderIds: [...selection.riderIds, riderId] };
}

// Marca o líder (escolhe-o também, se houver espaço).
export function setLeader(selection, riderId, blocked = new Set()) {
  if (blocked.has(riderId)) return selection;
  if (selection.riderIds.includes(riderId)) return { ...selection, leaderId: riderId };
  if (selection.riderIds.length >= LINEUP_SIZE) return selection;
  return { riderIds: [...selection.riderIds, riderId], leaderId: riderId };
}

// Plantel do jogador para o ecrã de treino.
export function rosterModel(game) {
  const season = game.season;
  const pool = game.riders.filter((r) => r.teamId === game.playerTeamId);
  const groups = TYPES.map((type) => ({
    type,
    label: SPECIALTY[type],
    riders: pool
      .filter((r) => r.type === type)
      .sort((a, b) => ageOf(season, a.born) - ageOf(season, b.born) || (a.id < b.id ? -1 : 1))
      .map((r) => {
        const age = ageOf(season, r.born);
        const focus = focusAttr(r);
        return { id: r.id, name: r.name, age, type: r.type, attrs: r.attrs, focus, focusLabel: ATTR_LABEL[focus], auto: !r.foco || r.foco === 'auto', potential: age < 25 ? potentialLabel(r) : null, injured: r.lesao ?? 0 };
      }),
  })).filter((g) => g.riders.length > 0);
  return { groups };
}

// Muda o foco de treino de um ciclista da equipa do jogador. Devolve o mesmo jogo se o pedido for inválido.
export function setFocus(game, riderId, focus) {
  if (focus !== 'auto' && !ATTRS.includes(focus)) return game;
  const r = game.riders.find((x) => x.id === riderId);
  if (!r || r.teamId !== game.playerTeamId) return game;
  return { ...game, riders: game.riders.map((x) => (x.id === riderId ? { ...x, foco: focus } : x)) };
}

export function allAuto(game) {
  return { ...game, riders: game.riders.map((x) => (x.teamId === game.playerTeamId ? { ...x, foco: 'auto' } : x)) };
}

const pct = (v) => `${Math.abs(Math.round(v * 1000) / 10).toString().replace('.', ',')} %`;
const money = (v) => `${v.toFixed(1).replace('.', ',')} M€`;
export const effectText = (e) => `Se cumprires: +${e.metRep} reputação, +${pct(e.metBudget)} orçamento, +${money(e.metBonus)}. Se falhares: ${e.failRep} reputação, −${pct(e.failBudget)} orçamento.`;
const withEffectText = (opts) => ({ top: opts.top.map((o) => ({ ...o, effectText: effectText(o.effect) })), result: opts.result.map((o) => ({ ...o, effectText: effectText(o.effect) })) });

// Pré-época: nível de treino, custos e objetivos.
export function preseasonModel(game) {
  const f = game.finance;
  const pay = payroll(activeSquad(game));
  const problems = squadProblems(activeSquad(game));
  const available = availableBudget(game);
  const ok = new Set(affordableLevels(available));
  return {
    season: game.season,
    teamName: game.teams.find((t) => t.id === game.playerTeamId).name,
    budget: f.budget,
    reserve: f.reserve,
    payroll: pay,
    available,
    objectives: f.objectives.map((o) => ({ text: o.text })),
    levels: Object.entries(TRAINING_LEVELS).map(([id, l]) => ({ id, label: l.label, cost: l.cost, rate: l.rate, carry: l.carry, affordable: ok.has(id), remaining: Math.round((available - l.cost) * 100) / 100 })),
    selected: f.level,
    reputation: f.reputation,
    lastSeason: f.lastSeason,
    problems,
    canStart: problems.length === 0,
    pendingCount: (game.pendingMoves ?? []).length,
    objectiveOptions: withEffectText(objectiveOptions(strengthRanks(game.teams, game.riders)[game.playerTeamId])),
    selectedObjectives: { top: f.objectives.find((o) => o.slot === 'top')?.level ?? 'normal', result: f.objectives.find((o) => o.slot === 'result')?.level ?? 'normal' },
  };
}

// Mercado: renovações, livres, outras equipas e vendas. Tudo calculado a partir de `game`; as ações são as de src/market.js.
export function marketModel(game) {
  const season = game.season;
  const row = (r) => ({ id: r.id, name: r.name, type: r.type, typeLabel: SPECIALTY[r.type], age: ageOf(season, r.born), ovr: topAttr(r) });
  const byOvr = (a, b) => b.ovr - a.ovr || (a.name < b.name ? -1 : 1);
  const active = activeSquad(game);
  const reserve = game.finance.reserve;
  const myRank = strengthRanks(game.teams, game.riders)[game.playerTeamId];
  const refused = new Set(game.refused ?? []);
  // Propostas possíveis a um ciclista: salário que ficaria com cada oferta e a probabilidade de aceitar (sem sorte).
  const proposals = (r, kind) => ({
    ask: salaryOf(r),
    refused: refused.has(r.id),
    offers: OFFERS.map((o) => { const c = acceptChance(game, r.id, o.id, kind, myRank); return { id: o.id, label: o.label, wage: Math.round(salaryOf(r) * o.mult * 100) / 100, chance: c, chanceLabel: chanceLabel(c) }; }),
  });
  const buyReason = (id, price) => (price > reserve ? 'Reserva insuficiente' : active.length >= SQUAD_MAX ? 'Plantel cheio' : buyRider(game, id) === game ? 'Indisponível' : null);
  const movesDone = summerOpen(game) && game.summer.moves >= SUMMER_MOVES;
  const sellReason = (r) => {
    if (sellRider(game, r.id) !== game) return null;
    if (movesDone) return `Já fizeste os ${SUMMER_MOVES} movimentos da janela`;
    const left = active.filter((x) => x.id !== r.id);
    if (left.length < SQUAD_MIN) return `Ficavas com ${left.length}; o mínimo são ${SQUAD_MIN}`;
    const support = left.filter((x) => x.type === 'rol' || x.type === 'greg').length;
    if (support < 8) return `Ficavas só com ${support} roladores/gregários; precisas de 8`;
    return 'Indisponível';
  };
  const names = teamName(game);
  const mine = game.riders.filter((r) => r.teamId === game.playerTeamId);
  const leaders = new Set(game.teams.filter((t) => t.id !== game.playerTeamId).map((t) => teamLeaderId(game.riders.filter((r) => r.teamId === t.id))));
  const rival = game.riders.filter((r) => r.teamId !== game.playerTeamId && r.teamId !== FREE_TEAM && !leaders.has(r.id) && !isExpired(r, season));
  const free = game.riders.filter((r) => r.teamId === FREE_TEAM);
  return {
    season,
    open: (game.finance.preseason && !game.finance.dismissed) || summerOpen(game),
    window: game.finance.preseason ? (game.finance.dismissed ? null : 'inverno') : summerOpen(game) ? 'verão' : null,
    movesLeft: summerOpen(game) ? Math.max(0, SUMMER_MOVES - game.summer.moves) : null,
    reserve,
    available: availableBudget(game),
    squadSize: active.length,
    problems: squadProblems(active),
    rules: [
      `Plantel entre ${SQUAD_MIN} e ${SQUAD_MAX} ciclistas.`,
      'Pelo menos 8 roladores ou gregários.',
      'O líder de cada equipa rival não se vende.',
      'Uma rival nunca fica com menos de 18 ciclistas.',
      `Janela de verão (1 a 15 de agosto): no máximo ${SUMMER_MOVES} movimentos (compras ou vendas).`,
      'A reserva é o que sobra do orçamento do patrocinador depois de salários e treino, e só cresce no fim de cada época. Cada equipa começa com uma reserva inicial (maior nas mais fracas); depois, para comprar mais, vende (o salário do contratado também tem de caber no orçamento).',
    ],
    tabs: {
      renew: mine.filter((r) => isExpired(r, season)).map((r) => ({ ...row(r), salary: salaryOf(r), ...proposals(r, 'renew') })).sort(byOvr),
      free: free.map((r) => ({ ...row(r), price: freePrice(r, season), reason: buyReason(r.id, freePrice(r, season)), ...proposals(r, 'buy') })).sort(byOvr),
      others: rival.map((r) => ({ ...row(r), price: marketPrice(r, season), teamName: names[r.teamId], reason: buyReason(r.id, marketPrice(r, season)), ...proposals(r, 'buy') })).sort(byOvr),
      sell: active.map((r) => ({ ...row(r), saleValue: saleValue(r, season), reason: sellReason(r) })).sort(byOvr),
    },
    canBuy: (id) => buyRider(game, id) !== game,
  };
}

// Escolha da equipa ao começar um jogo novo: as 10 equipas por força, com orçamento do patrocinador, força (média dos 7 melhores) e as 3 estrelas.
export function teamChoiceModel(game) {
  const ranks = strengthRanks(game.teams, game.riders);
  return game.teams
    .map((t) => {
      const squad = game.riders.filter((r) => r.teamId === t.id);
      const stars = [...squad].sort((a, b) => topAttr(b) - topAttr(a) || (a.name < b.name ? -1 : 1)).slice(0, 3).map((r) => r.name);
      const best7 = squad.map(topAttr).sort((a, b) => b - a).slice(0, 7);
      return { id: t.id, name: t.name, rank: ranks[t.id], budget: budgetForRank(ranks[t.id]), reserve: startReserveForRank(ranks[t.id]), strength: Math.round((best7.reduce((a, b) => a + b, 0) / best7.length) * 10) / 10, stars };
    })
    .sort((a, b) => a.rank - b.rank);
}

// Propostas depois do despedimento.
export function offersModel(game) {
  const ranks = strengthRanks(game.teams, game.riders);
  const cur = ranks[game.playerTeamId];
  return {
    reputation: game.finance.reputation,
    offers: game.finance.offers.map((o) => ({ teamId: o.teamId, name: o.name, rank: o.rank, budget: o.budget, note: o.rank > cur ? 'Equipa mais fraca' : 'Equipa mais forte' })),
  };
}

// Calendário: as provas da época com estado, vencedor e o teu melhor resultado.
export function calendarModel(game) {
  const riders = new Map(allRiders(game).map((r) => [r.id, r]));
  const next = game.calendar.findIndex((c) => !c.done);
  return game.calendar.map((c, index) => {
    const { course, name, km, stage } = entryInfo(game, index);
    const pos = c.done ? c.result.positions : [];
    const win = pos.find((p) => p.position === 1);
    const mine = pos.filter((p) => p.teamId === game.playerTeamId).map((p) => p.position);
    return { index, date: c.date, dateLabel: dateLabel(c.date), month: `${monthOf(c.date)} ${c.date.slice(0, 4)}`, fonte: course.fonte, name, km, stageNote: stage ? `${c.stages.filter((x) => x.done).length} de ${stage.count} etapas` : null, done: c.done, next: index === next, winner: win ? riders.get(win.riderId)?.name ?? null : null, myBest: mine.length ? Math.min(...mine) : null };
  });
}

// Classificações completas: 10 equipas e os 20 melhores ciclistas.
export function standingsModel(game) {
  const st = standings(game);
  const names = teamName(game);
  return {
    teams: st.teams.map((t, i) => ({ rank: i + 1, name: t.name, points: t.points, mine: t.teamId === game.playerTeamId })),
    riders: st.riders.slice(0, 20).map((r, i) => ({ rank: i + 1, name: r.name, teamName: names[r.teamId], points: r.points, mine: r.teamId === game.playerTeamId })),
  };
}

const LEVEL_LABEL = { seguro: 'Seguro', normal: 'Normal', ambicioso: 'Ambicioso' };

// Objetivos e finanças: orçamento, reserva, salários, treino, objetivos com nível, progresso e prémio, e o balanço anterior.
export function financeModel(game) {
  const f = game.finance;
  const teamRank = standings(game).teams.findIndex((t) => t.teamId === game.playerTeamId) + 1;
  const brief = financeBrief(game, teamRank);
  const opts = objectiveOptions(strengthRanks(game.teams, game.riders)[game.playerTeamId]);
  return {
    preseason: f.preseason,
    budget: f.budget,
    reserve: f.reserve,
    payroll: payroll(activeSquad(game)),
    available: availableBudget(game),
    training: TRAINING_LEVELS[f.level]?.label ?? f.level,
    reputation: f.reputation,
    seasonPrize: f.seasonPrize,
    objectives: f.objectives.map((o, i) => {
      const e = (opts[o.slot] ?? []).find((x) => x.level === (o.level ?? 'normal'))?.effect;
      return { text: o.text, level: o.level ?? 'normal', levelLabel: LEVEL_LABEL[o.level ?? 'normal'], progress: brief.objectives[i].progress, met: brief.objectives[i].met, reward: e ? effectText(e) : '' };
    }),
    lastSeason: f.lastSeason,
  };
}

// Lista de partida: as equipas e os 7 ciclistas de cada uma (papel e nível). As rivais já têm a convocatória provável;
// a tua mostra a sugestão até escolheres.
export function startListModel(game, index) {
  const { course, name: raceName, stage } = entryInfo(game, index);
  const { teams, riders } = raceField(game, index, undefined, stage ? stage.index : 0);
  const byId = new Map(riders.map((r) => [r.id, r]));
  const ROLE = { lider: 'Líder', sprinter: 'Sprinter', gregario: 'Gregário' };
  const ranks = strengthRanks(game.teams, game.riders);
  return {
    name: stage ? raceName : course.name,
    teams: teams
      .map((t) => ({
        id: t.id,
        name: t.name,
        mine: t.id === game.playerTeamId,
        rank: ranks[t.id],
        riders: t.riderIds.map((id) => byId.get(id)).map((r) => ({ id: r.id, name: r.name, roleLabel: ROLE[r.role], role: r.role, typeLabel: SPECIALTY[r.type], ovr: topAttr(r) })),
      }))
      .sort((a, b) => (b.mine - a.mine) || a.rank - b.rank),
  };
}

// Resultado de uma etapa da volta e a geral nesse momento (top 10 e a tua melhor posição, com diferenças ao líder).
export function stageResultModel(game, index, stageIdx) {
  const { entry, name, stage } = entryInfo(game, index);
  const st = entry.stages[stageIdx];
  const names = teamName(game);
  const riders = new Map(allRiders(game).map((r) => [r.id, r]));
  const rows = (positions, pointsOf = () => 0) => {
    const lead = positions[0]?.timeSec ?? 0;
    return positions.map((p) => ({ position: p.position, name: riders.get(p.riderId).name, teamName: names[p.teamId], gapSec: p.timeSec - lead, timeSec: p.timeSec, points: pointsOf(p.position), mine: p.teamId === game.playerTeamId }));
  };
  const done = entry.stages.slice(0, stageIdx + 1).filter((x) => x.done).map((x) => x.result.positions);
  const gc = rows(generalClassification(done, entry.out));
  const stageRows = rows(st.result.positions, (pos) => STAGE_POINTS[pos - 1] ?? 0);
  const best = (list) => list.find((r) => r.mine) ?? null;
  return {
    raceName: name,
    stageNo: stageIdx + 1,
    stageCount: stage.count,
    stageName: stage.stages[stageIdx].name,
    ttt: stage.stages[stageIdx].ttt,
    isLast: stageIdx === stage.count - 1,
    top10: stageRows.slice(0, 10),
    myStage: best(stageRows),
    general: gc.slice(0, 10),
    myGeneral: best(gc),
    prize: st.result.prize,
    injured: (st.result.injuries ?? []).map((id) => riders.get(id)).filter((r) => r && r.teamId === game.playerTeamId).map((r) => r.name),
  };
}

// Separador da barra de navegação que corresponde a cada ecrã (null: sem barra). Pré-época e fim de época mantêm a barra
// com o Painel ativo, para continuares a chegar ao plantel, ao calendário e ao mercado.
const TAB_OF = { dashboard: 'painel', preseason: 'painel', seasonEnd: 'painel', plantel: 'plantel', calendar: 'calendario', standings: 'calendario', market: 'mercado', finance: 'financas' };
export const tabOf = (screenName) => TAB_OF[screenName] ?? null;
