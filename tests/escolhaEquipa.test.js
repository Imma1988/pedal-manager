import { startGame, startSeason, finishRace, newSeason } from '../src/game';
import { budgetForRank, strengthRanks } from '../src/finance';
import { teamChoiceModel } from '../src/ui/viewmodel';
import { createSession, setPlayer, simulateRace } from '../src/ui/session';
import { raceField, raceSeed } from '../src/game';
import { courseById } from '../src/courses2026';
import { results } from '../src/engine';
import { playRace } from './helpers/playRace';

test('startGame(seed, teamId) põe o jogador na equipa escolhida, com o orçamento e objetivos dessa equipa', () => {
  const g = startGame(1, 'T8');
  expect(g.playerTeamId).toBe('T8');
  const rank = strengthRanks(g.teams, g.riders).T8;
  expect(g.finance.budget).toBe(budgetForRank(rank));
  expect(g.finance.objectives).toHaveLength(2);
  expect(startGame(1).playerTeamId).toBe('T0');
  expect(startGame(1, 'não-existe').playerTeamId).toBe('T0');
});

test('teamChoiceModel lista as 10 equipas por força, com orçamento, força e 3 estrelas', () => {
  const m = teamChoiceModel(startGame(1));
  expect(m).toHaveLength(10);
  expect(m.map((t) => t.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  expect(m[0].budget).toBeGreaterThan(m[9].budget);
  for (const t of m) {
    expect(t.stars).toHaveLength(3);
    expect(typeof t.name).toBe('string');
    expect(t.strength).toBeGreaterThan(60);
  }
  expect(m.find((t) => t.id === 'T0').name).toMatch(/UAE/);
});

test('a sessão usa a equipa do jogador do jogo: as ordens vão para o líder dessa equipa', () => {
  const g = startSession('T8');
  const s = createSession({ seed: raceSeed(g, 0), course: courseById(g.calendar[0].courseId), field: raceField(g, 0), playerTeamId: 'T8' });
  setPlayer(s, { leader: 'atacar' });
  expect(s.playerTeamId).toBe('T8');
  simulateRace(s);
  const mine = results(s.state).find((r) => r.teamId === 'T8');
  expect(mine).toBeDefined();
});

function startSession(team) {
  return startSeason(startGame(2, team), 'normal');
}

test('uma época inteira e a seguinte com outra equipa: o jogo corre e a classificação inclui a minha equipa', () => {
  let g = startSession('T5');
  for (let i = 0; i < g.calendar.length; i++) g = finishRace(g, i, playRace(g, i));
  expect(g.calendar.every((c) => c.done)).toBe(true);
  expect(newSeason(g).playerTeamId).toBe('T5');
}, 300000);

describe('lista de partida e regras do mercado', () => {
  const { startListModel, marketModel } = require('../src/ui/viewmodel');
  const { startGame, startSeason } = require('../src/game');
  test('startListModel: 10 equipas com 7 ciclistas, a minha primeiro', () => {
    const g = startSeason(startGame(7, 'T5'), 'normal');
    const m = startListModel(g, 0);
    expect(m.teams).toHaveLength(10);
    expect(m.teams[0].mine).toBe(true);
    expect(m.teams[0].id).toBe('T5');
    for (const t of m.teams) expect(t.riders).toHaveLength(7);
  });
  test('marketModel traz as regras e motivos de venda precisos', () => {
    const m = marketModel(startGame(7));
    expect(m.rules.length).toBeGreaterThanOrEqual(5);
    for (const r of m.tabs.sell) expect(r.reason).not.toBe('Plantel no mínimo');
  });
});

test('reserva inicial varia com a equipa: mais folga nas mais fracas', () => {
  const { teamChoiceModel } = require('../src/ui/viewmodel');
  const m = teamChoiceModel(startGame(1));
  expect(m[0].reserve).toBe(3);
  expect(m[9].reserve).toBe(7.5);
  const g = startGame(1, m[9].id);
  expect(g.finance.reserve).toBe(7.5);
  expect(startGame(1).finance.reserve).toBe(3);
});
