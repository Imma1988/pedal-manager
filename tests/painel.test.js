import { startGame, startSeason } from '../src/game';
import { dashboardModel, initialSelection } from '../src/ui/viewmodel';
import { simulateStage } from '../src/ui/session';
import { playEntry } from './helpers/playRace';

let g0;
beforeAll(() => {
  g0 = startSeason(startGame(1), 'normal');
});

const before = (g, i) => Array.from({ length: i }, (_, k) => k).reduce((acc, k) => playEntry(acc, k), g);
const tourIdx = () => g0.calendar.findIndex((c) => c.stages);

test('prep com a sugestão: 7 escolhidos, líder e pronto a largar', () => {
  const p = dashboardModel(g0).nextRace.prep;
  expect(p).toMatchObject({ chosen: 7, size: 7, canStart: true, fixed: false });
  expect(typeof p.leaderName).toBe('string');
});

test('prep com 6 ciclistas e sem líder não deixa largar e avisa na atenção', () => {
  const sug = initialSelection(g0, 0);
  const m = dashboardModel(g0, { riderIds: sug.riderIds.slice(0, 6), leaderId: null });
  expect(m.nextRace.prep.canStart).toBe(false);
  expect(m.attention).toContainEqual(expect.objectContaining({ id: 'lineup', target: 'lineup' }));
});

test('atenção avisa de lesionados no plantel', () => {
  const g = JSON.parse(JSON.stringify(g0));
  g.riders.find((r) => r.teamId === g.playerTeamId).lesao = 3;
  expect(dashboardModel(g).attention).toContainEqual(expect.objectContaining({ id: 'injured', target: 'plantel' }));
});

test('lastResult: null no início e a prova acabada depois de uma clássica', () => {
  expect(dashboardModel(g0).lastResult).toBeNull();
  const g = playEntry(g0, 0);
  const r = dashboardModel(g).lastResult;
  expect(r).toMatchObject({ kind: 'race', index: 0, stage: null });
  expect(r.best.position).toBeGreaterThanOrEqual(1);
  expect(typeof r.raceName).toBe('string');
});

test('volta: depois da 1.ª etapa a convocatória está fixa e o último resultado é a etapa', () => {
  const i = tourIdx();
  const g = simulateStage(before(g0, i), i);
  const m = dashboardModel(g);
  expect(m.nextRace.prep.fixed).toBe(true);
  expect(m.nextRace.prep.followers.length).toBeGreaterThan(0);
  expect(m.lastResult).toMatchObject({ kind: 'stage', index: i, stage: 0 });
});

test('volta terminada: último resultado é a volta', () => {
  const i = tourIdx();
  const g = playEntry(before(g0, i), i);
  expect(dashboardModel(g).lastResult).toMatchObject({ kind: 'tour', index: i });
});

test('fim da época: sem próxima prova, sem exceções e com último resultado', () => {
  const g = before(g0, g0.calendar.length);
  const m = dashboardModel(g);
  expect(m.nextRace).toBeNull();
  expect(m.lastResult).not.toBeNull();
  expect(m.attention).toBeDefined();
});

test('tabOf liga cada ecrã ao seu separador e esconde a barra nas fases fechadas', () => {
  const { tabOf } = require('../src/ui/viewmodel');
  expect(tabOf('dashboard')).toBe('painel');
  expect(tabOf('preseason')).toBe('painel');
  expect(tabOf('seasonEnd')).toBe('painel');
  expect(tabOf('plantel')).toBe('plantel');
  expect(tabOf('calendar')).toBe('calendario');
  expect(tabOf('standings')).toBe('calendario');
  expect(tabOf('market')).toBe('mercado');
  expect(tabOf('finance')).toBe('financas');
  for (const n of ['home', 'saves', 'teamSelect', 'offers', 'race', 'game', 'lineup', 'briefing']) expect(tabOf(n)).toBeNull();
});

test('draftFor: rascunho só vale para a mesma prova e época', () => {
  const { draftFor } = require('../src/ui/viewmodel');
  const sug = initialSelection(g0, 0);
  const mine = { season: 1, index: 0, selection: { riderIds: sug.riderIds.slice(0, 5), leaderId: null } };
  expect(draftFor(mine, g0, 0)).toBe(mine.selection);
  expect(draftFor(mine, g0, 1)).toEqual(initialSelection(g0, 1));
  expect(draftFor({ ...mine, season: 2 }, g0, 0)).toEqual(sug);
  expect(draftFor(null, g0, 0)).toEqual(sug);
});

test('draftFor rejeita rascunhos com ciclistas que já não estão disponíveis no plantel', () => {
  const { draftFor } = require('../src/ui/viewmodel');
  const sug = initialSelection(g0, 0);
  const g = JSON.parse(JSON.stringify(g0));
  const sold = g.riders.find((r) => r.id === sug.riderIds[0]);
  sold.teamId = 'outra';
  const draft = { season: 1, index: 0, selection: sug };
  expect(draftFor(draft, g, 0)).not.toBe(sug);
  const hurt = JSON.parse(JSON.stringify(g0));
  hurt.riders.find((r) => r.id === sug.riderIds[1]).lesao = 2;
  expect(draftFor(draft, hurt, 0)).not.toBe(sug);
  expect(draftFor(draft, g0, 0)).toBe(sug);
});

test('volta em curso: mesmo sem ninguém em prova o painel deixa simular a volta (sem largar)', () => {
  const i = tourIdx();
  const g = JSON.parse(JSON.stringify(simulateStage(before(g0, i), i)));
  const mine = new Set(g.riders.filter((r) => r.teamId === g.playerTeamId).map((r) => r.id));
  g.calendar[i].out.push(...mine);
  const p = dashboardModel(g).nextRace.prep;
  expect(p.followers).toHaveLength(0);
  expect(p.canStart).toBe(true);
  expect(p.canRace).toBe(false);
});
