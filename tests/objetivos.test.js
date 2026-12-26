import { startGame, startSeason, finishRace, newSeason, acceptOffer, previewSeasonEnd, GAME_VERSION } from '../src/game';
import { makeObjectives, nextReputation, nextBudget } from '../src/finance';
import { playRace } from './helpers/playRace';

const pre = (seed = 1) => startGame(seed);
const vazio = { positions: [], progress: { gains: [], injuries: [] }, prize: 0 };
// Fim de época sem resultados (equipa em 9.º por desempate) com contadores à medida.
const fim = (g, finance) => ({ ...g, calendar: g.calendar.map((c) => ({ ...c, done: true, result: vazio })), finance: { ...g.finance, ...finance } });

test('versão 7', () => {
  expect(GAME_VERSION).toBe(7);
  expect(pre().version).toBe(7);
  expect(pre().finance.top5).toBe(0);
});

test('startSeason sem níveis dá objetivos normais e o balanço coincide com o do passo 3', () => {
  const g = startSeason(pre(), 'basico');
  expect(g.finance.objectives.map((o) => o.level)).toEqual(['normal', 'normal']);
  for (const [wins, rank] of [[5, 1], [0, 9]]) {
    const f = fim(g, { wins, podiums: 0, top5: 0, objectives: makeObjectives(1) });
    const p = previewSeasonEnd(f);
    expect(p.reputationAfter).toBe(nextReputation(70, p.count));
    expect(p.budgetAfter).toBeCloseTo(nextBudget(f.finance.budget, p.count), 2);
    expect(rank).toBeGreaterThan(0);
  }
});

test('startSeason com níveis grava o nível; inválidos caem em normal', () => {
  const g = startSeason(pre(), 'basico', { top: 'ambicioso', result: 'seguro' });
  expect(g.finance.objectives.map((o) => o.level)).toEqual(['ambicioso', 'seguro']);
  const h = startSeason(pre(), 'basico', { top: 'turbo' });
  expect(h.finance.objectives.map((o) => o.level)).toEqual(['normal', 'normal']);
});

test('startSeason repetido ou fora da pré-época ignora novos níveis', () => {
  const g = startSeason(pre(), 'basico', { top: 'seguro', result: 'seguro' });
  expect(startSeason(g, 'basico', { top: 'ambicioso', result: 'ambicioso' })).toBe(g);
});

test('ambicioso falhado desce mais que normal falhado; seguro falhado desce menos', () => {
  const g = startSeason(pre(), 'basico');
  const rep = (level) => previewSeasonEnd(fim(g, { wins: 0, podiums: 0, top5: 0, objectives: makeObjectives(1, { top: level, result: level }) })).reputationAfter;
  expect(rep('ambicioso')).toBeLessThan(rep('normal'));
  expect(rep('normal')).toBeLessThan(rep('seguro'));
});

test('previewSeasonEnd devolve nível, cumprido e efeitos', () => {
  const g = startSeason(pre(), 'basico');
  const p = previewSeasonEnd(fim(g, { wins: 20, podiums: 0, top5: 0, objectives: makeObjectives(1, { top: 'seguro', result: 'ambicioso' }) }));
  expect(p.objectives.map((o) => [o.level, o.met])).toEqual([['seguro', false], ['ambicioso', true]]);
  expect(p.effects.bonus).toBe(3.5);
  expect(p.bonus).toBe(3.5);
});

test('newSeason soma o bónus à reserva e guarda-o em lastSeason', () => {
  const g = startSeason(pre(), 'basico');
  const f = fim(g, { wins: 20, podiums: 20, top5: 20, reserve: 10, objectives: makeObjectives(1, { top: 'normal', result: 'ambicioso' }) });
  const antes = f.finance.reserve;
  const p = previewSeasonEnd(f);
  const n = newSeason(f);
  expect(n.finance.reserve).toBeCloseTo(antes + p.bonus, 2);
  expect(n.finance.lastSeason.bonus).toBe(p.bonus);
  expect(n.finance.objectives.map((o) => o.level)).toEqual(['normal', 'normal']);
});

test('finishRace conta top5 (no máximo uma vez por prova)', () => {
  const g = startSeason(pre(2), 'normal');
  const g2 = finishRace(g, 0, playRace(g, 0));
  const mine = g2.calendar[0].result.positions.filter((p) => p.teamId === 'T0');
  expect(g2.finance.top5).toBe(mine.some((p) => p.position <= 5) ? 1 : 0);
});

test('acceptOffer repõe objetivos normais', () => {
  const g = pre();
  const d = { ...g, finance: { ...g.finance, dismissed: true, offers: [{ teamId: 'T5', name: 'x', rank: 6, budget: 12 }], objectives: makeObjectives(1, { top: 'ambicioso', result: 'ambicioso' }) } };
  expect(acceptOffer(d, 'T5').finance.objectives.map((o) => o.level)).toEqual(['normal', 'normal']);
});
