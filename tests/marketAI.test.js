import { startGame } from '../src/game';
import { rivalRound } from '../src/marketAI';
import { activeSquad, squadProblems, teamLeaderId, contractYears } from '../src/market';

// Época 2, pré-época, com contratos a acabar em todas as equipas.
function epoca2(seed = 3) {
  const g = startGame(seed);
  return { ...g, season: 2, riders: g.riders.map((r) => ({ ...r, contractEnd: contractYears(seed, r.id) })) };
}
const rivals = (g) => g.teams.filter((t) => t.id !== g.playerTeamId);

function checkInvariants(g) {
  const ids = g.riders.map((r) => r.id);
  expect(new Set(ids).size).toBe(ids.length);
  const teamIds = new Set(g.teams.map((t) => t.id));
  for (const r of g.riders) expect(teamIds.has(r.teamId) || r.teamId === 'FREE').toBe(true);
  for (const t of g.teams) {
    const onTeam = g.riders.filter((r) => r.teamId === t.id).map((r) => r.id).sort();
    expect([...t.riderIds].sort()).toEqual(onTeam);
    expect(t.reserve ?? 0).toBeGreaterThanOrEqual(0);
  }
  for (const t of rivals(g)) {
    const sq = activeSquad(g, t.id);
    expect(sq.length).toBeGreaterThanOrEqual(18);
    expect(sq.length).toBeLessThanOrEqual(22);
    expect(squadProblems(sq)).toEqual([]);
  }
}

test('é determinístico', () => {
  const g = epoca2();
  expect(rivalRound(g)).toEqual(rivalRound(g));
});

test('não muta o jogo recebido', () => {
  const g = epoca2();
  const copy = JSON.stringify(g);
  rivalRound(g);
  expect(JSON.stringify(g)).toBe(copy);
});

test('depois da ronda, as rivais ficam com 18–22 válidos e o estado coerente', () => {
  const { game } = rivalRound(epoca2());
  checkInvariants(game);
});

test('a equipa do jogador não é tocada e ninguém lhe é comprado', () => {
  const g = epoca2();
  const { game } = rivalRound(g);
  const mine = (x) => JSON.stringify(x.riders.filter((r) => r.teamId === x.playerTeamId));
  expect(mine(game)).toBe(mine(g));
  expect(game.teams.find((t) => t.id === 'T0')).toEqual(g.teams.find((t) => t.id === 'T0'));
});

test('os líderes rivais ficam na equipa', () => {
  const g = epoca2();
  const leaders = rivals(g).map((t) => [t.id, teamLeaderId(g.riders.filter((r) => r.teamId === t.id))]);
  const { game } = rivalRound(g);
  for (const [tid, id] of leaders) expect(game.riders.find((r) => r.id === id).teamId).toBe(tid);
});

test('há transferências entre rivais e o relatório tem preço e equipas', () => {
  const { report } = rivalRound(epoca2());
  expect(report.rivals.length).toBeGreaterThan(0);
  for (const m of report.rivals) expect(m).toMatchObject({ name: expect.any(String), from: expect.any(String), to: expect.any(String), price: expect.any(Number) });
  const prices = report.rivals.map((m) => m.price);
  expect([...prices].sort((a, b) => b - a)).toEqual(prices);
});

test('8 épocas seguidas mantêm as invariantes', () => {
  let g = epoca2();
  for (let e = 0; e < 8; e++) {
    g = rivalRound(g).game;
    checkInvariants(g);
    g = { ...g, season: g.season + 1 };
  }
});

test('ninguém é transferido duas vezes na mesma ronda', () => {
  for (const seed of [3, 4, 5]) {
    const { report } = rivalRound(epoca2(seed));
    const names = report.rivals.map((m) => m.name);
    expect(new Set(names).size).toBe(names.length);
  }
});
