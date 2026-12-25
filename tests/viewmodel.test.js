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
