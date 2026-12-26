import { startGame, startSeason, finishRace, standings } from '../src/game';
import { dashboardModel, resultModel, seasonEndModel } from '../src/ui/viewmodel';
import { playRace } from './helpers/playRace';
import { COURSES2026 } from '../src/courses2026';

const idx = (id) => COURSES2026.findIndex((c) => c.id === id);

let g0;
let g2;
let g8;
beforeAll(() => {
  g0 = startSeason(startGame(1), 'normal');
  g2 = [0, 1].reduce((g, i) => finishRace(g, i, playRace(g, i)), g0);
  g8 = Array.from({ length: COURSES2026.length }, (_, i) => i).reduce((g, i) => finishRace(g, i, playRace(g, i)), g0);
});

test('dashboardModel mostra a próxima prova, a minha posição e a tabela', () => {
  const m = dashboardModel(g2);
  expect(m.season).toBe(1);
  expect(m.nextRace).toMatchObject({ id: 'strade-bianche', index: 2, total: COURSES2026.length });
  expect(m.nextRace.course.segments.length).toBeGreaterThan(5);
  expect(m.teamTable.length).toBeLessThanOrEqual(6);
  expect(m.teamTable.some((t) => t.mine)).toBe(true);
  expect(m.myTeam.rank).toBeGreaterThanOrEqual(1);
  expect(m.riderTable).toHaveLength(5);
});

test('dashboardModel sem corridas por fazer tem nextRace null', () => {
  expect(dashboardModel(g8).nextRace).toBeNull();
});

test('resultModel devolve top 10 com pontos e marca os meus', () => {
  const m = resultModel(g2, 1);
  expect(m.raceName).toBe('Omloop Het Nieuwsblad');
  expect(m.top10).toHaveLength(10);
  expect(m.top10[0]).toMatchObject({ position: 1, points: 25 });
  expect(m.mine).toHaveLength(7);
  expect(m.mine.map((x) => x.position)).toEqual([...m.mine.map((x) => x.position)].sort((a, b) => a - b));
  expect(m.winnerTimeSec).toBeGreaterThan(3600);
});

test('seasonEndModel indica o campeão e a minha posição', () => {
  const m = seasonEndModel(g8);
  const st = standings(g8);
  expect(m.champion.name).toBe(st.teams[0].name);
  expect(m.teamTable).toHaveLength(10);
  expect(m.myRank).toBe(st.teams.findIndex((t) => t.teamId === 'T0') + 1);
  expect(m.riderTop).toHaveLength(3);
});

test('os modelos de vista não alteram o jogo', () => {
  const antes = JSON.stringify(g2);
  dashboardModel(g2);
  resultModel(g2, 0);
  seasonEndModel(g2);
  expect(JSON.stringify(g2)).toBe(antes);
});

describe('briefingModel', () => {
  const { briefingModel } = require('../src/ui/viewmodel');

  test('Paris-Roubaix: muito pavé, sectores contados e momentos com texto', () => {
    const m = briefingModel(g0, idx('paris-roubaix'));
    expect(m.name).toBe('Paris-Roubaix');
    expect(m.index).toBe(idx('paris-roubaix'));
    expect(m.total).toBe(COURSES2026.length);
    expect(m.facts.paveKm).toBeGreaterThan(40);
    expect(m.facts.paveSectors).toBeGreaterThanOrEqual(20);
    expect(m.moments.length).toBeGreaterThanOrEqual(2);
    expect(m.moments.every((x) => x.km > 0 && typeof x.text === 'string' && x.text.length > 5)).toBe(true);
    expect(m.moments.map((x) => x.km)).toEqual([...m.moments.map((x) => x.km)].sort((a, b) => a - b));
  });

  test('Liège: muitas subidas e sem pavé', () => {
    const m = briefingModel(g0, idx('liege-bastogne-liege'));
    expect(m.facts.climbs).toBeGreaterThanOrEqual(8);
    expect(m.facts.paveKm).toBe(0);
  });

  test('favoritos: 3 líderes rivais, nunca da minha equipa, ordenados', () => {
    const m = briefingModel(g0, 0);
    expect(m.favourites).toHaveLength(3);
    expect(m.favourites.every((f) => f.teamName && f.name)).toBe(true);
    expect(m.favourites.some((f) => f.teamName === 'UAE Team Emirates')).toBe(false);
    expect(new Set(m.favourites.map((f) => f.teamName)).size).toBe(3);
  });

  test('o momento "faltam 30 km" aparece sempre', () => {
    for (let i = 0; i < COURSES2026.length; i++) {
      const m = briefingModel(g0, i);
      expect(m.moments.some((x) => /30 km/.test(x.text))).toBe(true);
    }
  });
});

describe('convocatória', () => {
  const { lineupModel, toggleSelection, setLeader, initialSelection } = require('../src/ui/viewmodel');
  test('lineupModel com a sugestão pode largar: 20 ciclistas, 7 escolhidos, 1 líder', () => {
    const sel = initialSelection(g0, 0);
    const m = lineupModel(g0, 0, sel);
    const todos = m.groups.flatMap((x) => x.riders);
    expect(todos).toHaveLength(20);
    expect(todos.filter((r) => r.selected)).toHaveLength(7);
    expect(todos.filter((r) => r.leader)).toHaveLength(1);
    expect(m.canStart).toBe(true);
    expect(m.groups.map((x) => x.label)[0]).toBe('Trepador');
  });
  test('com 6 escolhidos ou sem líder não pode largar', () => {
    const sel = initialSelection(g0, 0);
    expect(lineupModel(g0, 0, toggleSelection(sel, sel.riderIds[3])).canStart).toBe(false);
    expect(lineupModel(g0, 0, { ...sel, leaderId: null }).canStart).toBe(false);
  });
  test('toggleSelection ignora o 8.º, retira e limpa o líder', () => {
    const sel = initialSelection(g0, 0);
    const fora = g0.riders.find((r) => r.teamId === 'T0' && !sel.riderIds.includes(r.id)).id;
    expect(toggleSelection(sel, fora)).toBe(sel);
    const sem = toggleSelection(sel, sel.leaderId);
    expect(sem.riderIds).toHaveLength(6);
    expect(sem.leaderId).toBeNull();
    expect(sel.riderIds).toHaveLength(7); // não muda o original
  });
  test('setLeader muda o líder, escolhe se houver espaço e ignora se estiver cheio', () => {
    const sel = initialSelection(g0, 0);
    const outro = sel.riderIds.find((id) => id !== sel.leaderId);
    expect(setLeader(sel, outro).leaderId).toBe(outro);
    const fora = g0.riders.find((r) => r.teamId === 'T0' && !sel.riderIds.includes(r.id)).id;
    expect(setLeader(sel, fora)).toBe(sel);
    const seis = toggleSelection(sel, outro);
    const com = setLeader(seis, fora);
    expect(com.riderIds).toContain(fora);
    expect(com.leaderId).toBe(fora);
  });
});

describe('plantel, evolução e reformas', () => {
  const { rosterModel, setFocus, allAuto, lineupModel, toggleSelection, initialSelection } = require('../src/ui/viewmodel');
  const { newSeason } = require('../src/game');
  test('rosterModel agrupa os 20 da UAE; potencial só abaixo dos 25 anos; tudo automático ao início', () => {
    const m = rosterModel(g0);
    const todos = m.groups.flatMap((x) => x.riders);
    expect(todos).toHaveLength(20);
    expect(m.groups).toHaveLength(5);
    expect(todos.every((r) => r.auto)).toBe(true);
    for (const r of todos) expect(r.potential === null).toBe(r.age >= 25);
  });
  test('setFocus muda o foco, ignora outra equipa e foco inválido, sem mutar', () => {
    const mine = g0.riders.find((r) => r.teamId === 'T0');
    const g = setFocus(g0, mine.id, 'descida');
    expect(g.riders.find((r) => r.id === mine.id).foco).toBe('descida');
    expect(g0.riders.find((r) => r.id === mine.id).foco).toBe('auto');
    expect(setFocus(g0, g0.riders.find((r) => r.teamId === 'T1').id, 'descida')).toBe(g0);
    expect(setFocus(g0, mine.id, 'voar')).toBe(g0);
    const m = rosterModel(g).groups.flatMap((x) => x.riders).find((r) => r.id === mine.id);
    expect(m).toMatchObject({ focus: 'descida', auto: false });
    expect(rosterModel(allAuto(g)).groups.flatMap((x) => x.riders).every((r) => r.auto)).toBe(true);
  });
  test('lesionado não é selecionável e toggleSelection com blocked ignora-o', () => {
    const g = JSON.parse(JSON.stringify(g0));
    const sel = initialSelection(g, 0);
    const fora = g.riders.find((r) => r.teamId === 'T0' && !sel.riderIds.includes(r.id));
    fora.lesao = 2;
    const fx = lineupModel(g, 0, sel).groups.flatMap((x) => x.riders).find((r) => r.id === fora.id);
    expect(fx).toMatchObject({ injured: 2, selectable: false });
    const menos = toggleSelection(toggleSelection(sel, sel.riderIds[1]), fora.id, new Set([fora.id]));
    expect(menos.riderIds).not.toContain(fora.id);
  });
  test('resultModel traz a evolução e as lesões só da minha equipa', () => {
    const g = JSON.parse(JSON.stringify(g0));
    const state = playRace(g, 0);
    state.log.push(...state.riders.map((r) => ({ km: 5, kind: 'queda', riderId: r.id })));
    const j = g.riders.find((r) => r.teamId === 'T0' && 2026 - r.born <= 23);
    j.foco = 'montanha';
    j.potencial.montanha = j.attrs.montanha + 10;
    let gg = finishRace(g, 0, state);
    gg = finishRace(gg, 1, playRace(gg, 1));
    const t0 = gg.riders.find((r) => r.teamId === 'T0').id;
    const t1 = gg.riders.find((r) => r.teamId === 'T1').id;
    gg.calendar[0].result.progress.injuries = [{ riderId: t0, races: 2 }, { riderId: t1, races: 1 }];
    const m = resultModel(gg, 0);
    expect(m.progress.injuries).toEqual([{ name: gg.riders.find((r) => r.id === t0).name, races: 2 }]);
    expect(m.progress).toHaveProperty('gains');
  });
  test('seasonEndModel traz reformas e jovens, e o painel o número de lesionados', () => {
    const g = newSeason({ ...JSON.parse(JSON.stringify(g8)), season: 12 });
    const m = seasonEndModel({ ...g, calendar: g8.calendar });
    expect(m.report.retired.length + m.report.othersRetired).toBeGreaterThan(0);
    expect(typeof m.report.othersRetired).toBe('number');
    const g2 = JSON.parse(JSON.stringify(g0));
    g2.riders.find((r) => r.teamId === 'T0').lesao = 2;
    expect(dashboardModel(g2).hasInjured).toBe(1);
  });
});

test('o painel mostra o relatório de reformas só no início da época', () => {
  const { newSeason } = require('../src/game');
  const g = newSeason({ ...JSON.parse(JSON.stringify(g0)), season: 12 });
  expect(dashboardModel(g).report).not.toBeNull();
  expect(dashboardModel(g0).report).toBeNull();
});

describe('finanças nos ecrãs', () => {
  const { preseasonModel, offersModel } = require('../src/ui/viewmodel');
  const { previewSeasonEnd, newSeason, startSeason: iniciar } = require('../src/game');
  test('preseasonModel: 3 níveis, normal selecionado e orçamento disponível', () => {
    const g = startGame(1);
    const m = preseasonModel(g);
    expect(m.levels.map((l) => l.id)).toEqual(['basico', 'normal', 'intensivo']);
    expect(m.selected).toBe('normal');
    expect(m.levels.every((l) => l.affordable)).toBe(true);
    expect(m.available).toBeCloseTo(m.budget + g.finance.reserve - m.payroll, 2);
    expect(m.objectives).toHaveLength(2);
    expect(m.reputation).toBe(70);
  });
  test('com orçamento curto só o básico é acessível', () => {
    const g = JSON.parse(JSON.stringify(startGame(1)));
    g.finance.budget = 1;
    expect(preseasonModel(g).levels.filter((l) => l.affordable).map((l) => l.id)).toEqual(['basico']);
  });
  test('offersModel de um jogo despedido tem 3 propostas', () => {
    const g = JSON.parse(JSON.stringify(startGame(1)));
    g.finance.reputation = 50;
    const d = newSeason(g);
    const m = offersModel(d);
    expect(m.offers).toHaveLength(3);
    expect(m.offers.every((o) => o.name && o.note)).toBe(true);
    expect(m.reputation).toBe(30);
  });
  test('dashboard e fim de época mostram finanças coerentes com previewSeasonEnd e newSeason', () => {
    expect(dashboardModel(g2).finance.objectives).toHaveLength(2);
    expect(dashboardModel(g2).finance.reputation).toBe(70);
    const m = seasonEndModel(g8);
    const p = previewSeasonEnd(g8);
    expect(m.finance.count).toBe(p.count);
    const n = newSeason(g8);
    expect(n.finance.reputation).toBe(m.finance.reputationAfter);
    expect(n.finance.budget).toBe(m.finance.budgetNext);
    expect(m.finance.dismissed).toBe(n.finance.dismissed);
  });
});

describe('mercado nos ecrãs', () => {
  const { marketModel } = require('../src/ui/viewmodel');
  const { marketPrice, freePrice, saleValue, teamLeaderId, activeSquad, squadProblems } = require('../src/market');
  const { preseasonModel, dashboardModel: dash } = require('../src/ui/viewmodel');
  const base = () => ({ ...JSON.parse(JSON.stringify(startGame(1))), finance: { ...startGame(1).finance, reserve: 50 } });

  test('marketModel tem as quatro listas coerentes com os preços', () => {
    const g = base();
    const m = marketModel(g);
    expect(m.reserve).toBe(50);
    expect(m.squadSize).toBe(20);
    expect(m.problems).toEqual([]);
    expect(m.tabs.sell).toHaveLength(20);
    const first = m.tabs.sell[0];
    const r = g.riders.find((x) => x.id === first.id);
    expect(first.saleValue).toBe(saleValue(r, g.season));
    const o = m.tabs.others[0];
    expect(o.price).toBe(marketPrice(g.riders.find((x) => x.id === o.id), g.season));
    const ovr = m.tabs.others.map((x) => x.ovr);
    expect([...ovr].sort((a, b) => b - a)).toEqual(ovr);
  });
  test('"outras equipas" não inclui líderes nem ciclistas do jogador', () => {
    const g = base();
    const leaders = new Set(g.teams.filter((t) => t.id !== g.playerTeamId).map((t) => teamLeaderId(g.riders.filter((r) => r.teamId === t.id))));
    const m = marketModel(g);
    expect(m.tabs.others.some((x) => leaders.has(x.id))).toBe(false);
    expect(m.tabs.others.some((x) => g.riders.find((r) => r.id === x.id).teamId === g.playerTeamId)).toBe(false);
    expect(m.tabs.others).toHaveLength(180 - 9);
  });
  test('renovações e livres vêm dos expirados e de FREE; canBuy reflete a reserva', () => {
    const g = base();
    g.season = 2;
    g.riders = g.riders.map((r, i) => (r.teamId === 'T0' && i < 4 ? { ...r, contractEnd: 1 } : r.teamId === 'T0' ? { ...r, contractEnd: 3 } : r));
    const free = g.riders.find((r) => r.teamId === 'T4');
    g.riders = g.riders.map((r) => (r.id === free.id ? { ...r, teamId: 'FREE' } : r));
    g.teams = g.teams.map((t) => ({ ...t, riderIds: t.riderIds.filter((id) => id !== free.id) }));
    const m = marketModel(g);
    expect(m.tabs.renew).toHaveLength(4);
    expect(m.tabs.free.map((x) => x.id)).toEqual([free.id]);
    expect(m.tabs.free[0].price).toBe(freePrice(free, 2));
    expect(m.canBuy(free.id)).toBe(true);
    expect(marketModel({ ...g, finance: { ...g.finance, reserve: 0 } }).canBuy(free.id)).toBe(false);
  });
  test('preseasonModel: canStart falso com plantel inválido e problems com texto', () => {
    const g = base();
    expect(preseasonModel(g).canStart).toBe(true);
    g.riders = g.riders.map((r) => (r.teamId === 'T0' ? { ...r, contractEnd: 0 } : r));
    g.season = 2;
    const p = preseasonModel(g);
    expect(p.canStart).toBe(false);
    expect(p.problems.length).toBeGreaterThan(0);
    expect(activeSquad(g).length).toBe(0);
    expect(squadProblems(activeSquad(g)).length).toBeGreaterThan(0);
  });
  test('dashboardModel.marketReport espelha game.marketReport', () => {
    const g = JSON.parse(JSON.stringify(g2));
    g.marketReport = null;
    expect(dash(g).marketReport).toBeNull();
    g.marketReport = { mine: [{ kind: 'in', name: 'A', price: 1 }], rivals: [{ name: 'B', from: 'X', to: 'Y', price: 2 }] };
    expect(dash(g).marketReport).toEqual(g.marketReport);
  });
});

describe('menu e objetivos nos ecrãs', () => {
  const vm = require('../src/ui/viewmodel');
  const { availableBudget } = require('../src/game');
  const { payroll } = require('../src/finance');
  const { activeSquad } = require('../src/market');

  test('calendarModel: todas as provas, estado, vencedor e o teu melhor', () => {
    const m = vm.calendarModel(g2);
    expect(m).toHaveLength(COURSES2026.length);
    expect(m[0]).toMatchObject({ index: 0, done: true, next: false });
    expect(typeof m[0].winner).toBe('string');
    expect(m[0].myBest === null || m[0].myBest >= 1).toBe(true);
    expect(m[2]).toMatchObject({ done: false, next: true, winner: null, myBest: null });
    expect(m.filter((x) => x.next)).toHaveLength(1);
    expect(vm.calendarModel(g8).some((x) => x.next)).toBe(false);
  });
  test('standingsModel: 10 equipas e 20 ciclistas ordenados, uma equipa tua', () => {
    const m = vm.standingsModel(g8);
    expect(m.teams).toHaveLength(10);
    expect(m.riders).toHaveLength(20);
    expect(m.teams.filter((t) => t.mine)).toHaveLength(1);
    const pts = m.teams.map((t) => t.points);
    expect([...pts].sort((a, b) => b - a)).toEqual(pts);
    expect(m.teams[0].rank).toBe(1);
  });
  test('financeModel coerente com o jogo', () => {
    const m = vm.financeModel(g2);
    expect(m.reserve).toBe(g2.finance.reserve);
    expect(m.budget).toBe(g2.finance.budget);
    expect(m.payroll).toBe(payroll(activeSquad(g2)));
    expect(m.available).toBe(availableBudget(g2));
    expect(m.objectives).toHaveLength(2);
    expect(m.objectives[0]).toMatchObject({ level: 'normal' });
    expect(m.objectives[0].reward).toMatch(/M€/);
    expect(m.preseason).toBe(false);
  });
  test('preseasonModel: opções de objetivo com efeito escrito e seleção por omissão', () => {
    const p = vm.preseasonModel(startGame(1));
    expect(p.objectiveOptions.top).toHaveLength(3);
    expect(p.objectiveOptions.result).toHaveLength(3);
    for (const o of [...p.objectiveOptions.top, ...p.objectiveOptions.result]) {
      expect(o.effectText).toContain(`+${o.effect.metRep} reputação`);
      expect(o.effectText).toContain(`${o.effect.failRep} reputação`);
      expect(o.effectText).toContain('M€');
    }
    expect(p.selectedObjectives).toEqual({ top: 'normal', result: 'normal' });
  });
  test('marketModel.open só na pré-época', () => {
    expect(vm.marketModel(startGame(1)).open).toBe(true);
    expect(vm.marketModel(g0).open).toBe(false);
  });
});

describe('datas e proveniência (calendário anual)', () => {
  const vm = require('../src/ui/viewmodel');
  test('calendarModel traz data, mês e fonte; a Strade Bianche é a 3.ª e em março', () => {
    const m = vm.calendarModel(g0);
    expect(m[2]).toMatchObject({ dateLabel: '7 mar 2026', month: 'março 2026', fonte: 'oficial' });
    expect(m[0].month).toBe('fevereiro 2026');
    expect(m.find((x) => x.name === 'Omloop Het Nieuwsblad').fonte).toBe('secundária');
  });
  test('dashboardModel mostra a data de hoje e quantos dias faltam para a próxima prova', () => {
    const d = vm.dashboardModel(g0);
    expect(d.today).toBe('1 jan 2026');
    expect(d.nextRace).toMatchObject({ date: '1 fev 2026', daysTo: 31 });
  });
  test('briefingModel diz de onde vêm os dados do percurso e o que é estimado', () => {
    expect(vm.briefingModel(g0, idx('paris-roubaix')).dataNote).toMatch(/oficiais/);
    const o = vm.briefingModel(g0, idx('omloop-het-nieuwsblad'));
    expect(o.dataNote).toMatch(/secundárias/);
    expect(o.dataNote).toMatch(/Estimado no jogo/);
    expect(o.dateLabel).toBe('28 fev 2026');
  });
});

describe('visto nos objetivos cumpridos de forma definitiva', () => {
  const vm = require('../src/ui/viewmodel');
  const com = (g, fin) => ({ ...g, finance: { ...g.finance, ...fin } });
  const base = () => JSON.parse(JSON.stringify(g0));
  test('vitórias: sem visto abaixo do alvo e com visto ao atingi-lo', () => {
    const g = base();
    g.finance.objectives = [{ id: 'top', n: 2, text: 'Terminar no top 2', level: 'normal', slot: 'top' }, { id: 'wins', n: 3, text: 'Ganhar 3 provas', level: 'normal', slot: 'result' }];
    expect(vm.dashboardModel(com(g, { wins: 2 })).finance.objectives.map((o) => o.met)).toEqual([false, false]);
    expect(vm.dashboardModel(com(g, { wins: 3 })).finance.objectives.map((o) => o.met)).toEqual([false, true]);
    expect(vm.financeModel(com(g, { wins: 3 })).objectives.map((o) => o.met)).toEqual([false, true]);
  });
  test('pódios e top 5 também; a classificação de equipas nunca tem visto durante a época', () => {
    const g = base();
    g.finance.objectives = [{ id: 'top', n: 10, text: 'top 10', level: 'normal', slot: 'top' }, { id: 'podium', n: 3, text: '3 pódios', level: 'normal', slot: 'result' }];
    expect(vm.dashboardModel(com(g, { podiums: 3 })).finance.objectives.map((o) => o.met)).toEqual([false, true]);
    g.finance.objectives[1] = { id: 'top5', n: 2, text: '2 top 5', level: 'normal', slot: 'result' };
    expect(vm.dashboardModel(com(g, { top5: 2 })).finance.objectives[1].met).toBe(true);
    expect(vm.dashboardModel(com(g, { top5: 1 })).finance.objectives[1].met).toBe(false);
  });
});
