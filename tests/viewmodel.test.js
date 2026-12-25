import { startGame, finishRace, standings } from '../src/game';
import { dashboardModel, resultModel, seasonEndModel } from '../src/ui/viewmodel';
import { playRace } from './helpers/playRace';

let g0;
let g2;
let g8;
beforeAll(() => {
  g0 = startGame(1);
  g2 = [0, 1].reduce((g, i) => finishRace(g, i, playRace(g, i)), g0);
  g8 = Array.from({ length: 8 }, (_, i) => i).reduce((g, i) => finishRace(g, i, playRace(g, i)), g0);
});

test('dashboardModel mostra a próxima prova, a minha posição e a tabela', () => {
  const m = dashboardModel(g2);
  expect(m.season).toBe(1);
  expect(m.nextRace).toMatchObject({ id: 'ronde-van-vlaanderen', index: 2, total: 8 });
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
  expect(m.raceName).toBe('Milano-Sanremo');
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
    const m = briefingModel(g0, 3);
    expect(m.name).toBe('Paris-Roubaix');
    expect(m.index).toBe(3);
    expect(m.total).toBe(8);
    expect(m.facts.paveKm).toBeGreaterThan(40);
    expect(m.facts.paveSectors).toBeGreaterThanOrEqual(20);
    expect(m.moments.length).toBeGreaterThanOrEqual(2);
    expect(m.moments.every((x) => x.km > 0 && typeof x.text === 'string' && x.text.length > 5)).toBe(true);
    expect(m.moments.map((x) => x.km)).toEqual([...m.moments.map((x) => x.km)].sort((a, b) => a - b));
  });

  test('Liège: muitas subidas e sem pavé', () => {
    const m = briefingModel(g0, 6);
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
    for (let i = 0; i < 8; i++) {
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
