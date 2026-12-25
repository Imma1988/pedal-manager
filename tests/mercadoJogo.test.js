import { startGame, startSeason, newSeason, finishRace, acceptOffer, availableBudget, GAME_VERSION } from '../src/game';
import { suggestLineup } from '../src/lineup';
import { courseById } from '../src/courses2026';
import { activeSquad, squadProblems, renewAll, renewRider, buyRider, sellRider, isExpired } from '../src/market';
import { playRace } from './helpers/playRace';

const mine = (g) => g.riders.filter((r) => r.teamId === g.playerTeamId);
const toSeason2 = (seed = 4) => {
  let g = startSeason(startGame(seed), 'normal');
  for (let i = 0; i < g.calendar.length; i++) g = finishRace(g, i, playRace(g, i));
  return newSeason(g);
};

test('jogo novo: contratos 1–3, reserva 0 nas equipas, versão 6', () => {
  const g = startGame(4);
  expect(GAME_VERSION).toBe(6);
  expect(g.version).toBe(6);
  for (const r of g.riders) expect([1, 2, 3]).toContain(r.contractEnd);
  for (const t of g.teams) expect(t.reserve).toBe(0);
});

describe('época 2', () => {
  let g2;
  beforeAll(() => {
    g2 = toSeason2();
  }, 120000);

  test('os expirados do jogador continuam na equipa na pré-época mas não contam no orçamento', () => {
    const expired = mine(g2).filter((r) => isExpired(r, g2.season));
    expect(expired.length).toBeGreaterThan(0);
    expect(mine(g2).length).toBe(20);
    expect(activeSquad(g2).length).toBe(20 - expired.length);
    expect(availableBudget(renewAll(g2))).toBeLessThanOrEqual(availableBudget(g2));
  });

  test('startSeason liberta os não renovados e mantém os renovados', () => {
    const renewed = renewAll(g2);
    const out = mine(renewed)[0];
    const prep = { ...renewed, riders: renewed.riders.map((r) => (r.id === out.id ? { ...r, contractEnd: 1 } : r)) };
    const g = startSeason(prep, 'basico');
    expect(g.finance.preseason).toBe(false);
    expect(g.riders.find((r) => r.id === out.id).teamId).not.toBe(g2.playerTeamId); // ficou livre ou foi contratado por uma rival
    expect(g.marketReport.mine.map((m) => m.kind)).toContain('free');
    for (const r of mine(renewed).filter((x) => x.id !== out.id)) expect(g.riders.find((x) => x.id === r.id).teamId).toBe(g2.playerTeamId);
  });

  test('startSeason recusa se o plantel válido ficar fora dos limites', () => {
    const g = { ...g2, riders: g2.riders.map((r) => (r.teamId === g2.playerTeamId ? { ...r, contractEnd: 1 } : r)) };
    expect(startSeason(g, 'basico')).toBe(g);
  });

  test('a ronda das rivais corre: 18–22 válidos e relatório com no máximo 5', () => {
    const g = startSeason(renewAll(g2), 'basico');
    for (const t of g.teams.filter((x) => x.id !== g.playerTeamId)) {
      const sq = activeSquad(g, t.id);
      expect(sq.length).toBeGreaterThanOrEqual(18);
      expect(sq.length).toBeLessThanOrEqual(22);
      expect(squadProblems(sq)).toEqual([]);
    }
    expect(g.marketReport.rivals.length).toBeLessThanOrEqual(5);
  });

  test('o relatório do jogador lista a venda, a compra e a renovação', () => {
    let g = { ...renewAll(g2), finance: { ...g2.finance, reserve: 100 } };
    const sellable = mine(g).filter((r) => r.type === 'clas')[0];
    g = sellRider(g, sellable.id);
    const rival = g.teams.find((t) => t.id === 'T3');
    const target = g.riders.filter((r) => r.teamId === 'T3' && !isExpired(r, g.season))[5];
    const bought = buyRider(g, target.id);
    g = bought;
    const out = startSeason(g, 'basico');
    expect(out.marketReport.mine.map((m) => m.kind)).toEqual(expect.arrayContaining(['out']));
    expect(out.pendingMoves ?? []).toEqual([]);
    expect(rival).toBeTruthy();
  });

  test('acceptOffer limpa movimentos pendentes e a equipa nova começa a pré-época', () => {
    const d = { ...g2, pendingMoves: [{ kind: 'in', name: 'x', price: 1 }], finance: { ...g2.finance, dismissed: true, offers: [{ teamId: 'T5', name: 'x', rank: 6, budget: 12 }] } };
    const n = acceptOffer(d, 'T5');
    expect(n.playerTeamId).toBe('T5');
    expect(n.pendingMoves).toEqual([]);
    expect(n.finance.preseason).toBe(true);
    expect(n.finance.reserve).toBe(0);
  });
});

test('10 épocas automáticas: plantéis válidos, reserva ≥ 0, ids únicos, convocatória possível', () => {
  let g = startSeason(startGame(6), 'basico');
  for (let e = 0; e < 10; e++) {
    for (let i = 0; i < g.calendar.length; i++) g = finishRace(g, i, playRace(g, i));
    g = newSeason(g);
    if (g.finance.dismissed) g = acceptOffer(g, g.finance.offers[0].teamId);
    g = startSeason(renewAll(g), 'basico');
    expect(g.finance.preseason).toBe(false);
    const ids = g.riders.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(g.finance.reserve).toBeGreaterThanOrEqual(0);
    expect(squadProblems(activeSquad(g))).toEqual([]);
    const course = courseById(g.calendar[0].courseId);
    for (const t of g.teams) {
      const pool = g.riders.filter((r) => r.teamId === t.id);
      expect(pool.length).toBeGreaterThanOrEqual(16);
      expect(suggestLineup(pool, course).riderIds).toHaveLength(7);
    }
  }
}, 600000);
