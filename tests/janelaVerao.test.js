import { startGame, startSeason, finishRace, newSeason } from '../src/game';
import { renewAll, buyRider, sellRider, renewRider, activeSquad, squadProblems, SQUAD_MIN, SQUAD_MAX, FREE_TEAM } from '../src/market';
import { marketModel } from '../src/ui/viewmodel';
import { COURSES2026 } from '../src/courses2026';
import { playRace } from './helpers/playRace';

const upTo = (g, courseId) => {
  const stop = g.calendar.findIndex((c) => c.courseId === courseId);
  for (let i = 0; i <= stop; i++) if (!g.calendar[i].done) g = finishRace(g, i, playRace(g, i));
  return g;
};
let sanSeb; // época 1, logo depois da prova de 1 de agosto
beforeAll(() => {
  sanSeb = upTo(startSeason(startGame(3), 'normal'), 'san-sebastian');
}, 240000);

test('a janela de verão abre depois da prova de 1 de agosto e o mercado deixa de ser só de consulta', () => {
  expect(sanSeb.date).toBe('2026-08-01');
  expect(sanSeb.summer).toMatchObject({ open: true, moves: 0 });
  const m = marketModel(sanSeb);
  expect(m.open).toBe(true);
  expect(m.window).toBe('verão');
  expect(m.movesLeft).toBe(2);
});

test('antes de agosto o mercado está fechado e não há janela', () => {
  const g = upTo(startSeason(startGame(3), 'normal'), 'eschborn-frankfurt');
  expect(g.summer.open).toBe(false);
  const m = marketModel(g);
  expect(m.open).toBe(false);
  expect(m.window).toBeNull();
  expect(m.movesLeft).toBeNull();
});

test('só 2 compras/vendas na janela; renovar não conta', () => {
  let g = sanSeb;
  const alheios = g.riders.filter((r) => r.teamId !== g.playerTeamId && r.teamId !== FREE_TEAM);
  // vende 2 (os de menor valor que o plantel permite)
  const vendiveis = activeSquad(g).filter((r) => sellRider(g, r.id) !== g);
  expect(vendiveis.length).toBeGreaterThan(2);
  g = sellRider(g, vendiveis[0].id);
  expect(g.summer.moves).toBe(1);
  g = sellRider(g, vendiveis[1].id);
  expect(g.summer.moves).toBe(2);
  expect(marketModel(g).movesLeft).toBe(0);
  const antes = g;
  expect(sellRider(g, vendiveis[2].id)).toBe(antes);
  const alvo = alheios.find((r) => buyRider(sanSeb, r.id) !== sanSeb);
  expect(alvo).toBeDefined();
  expect(buyRider(g, alvo.id)).toBe(antes);
  expect(renewRider(g, vendiveis[2].id, 2)).toBe(g); // sem contratos por renovar: não faz nada nem conta
  expect(g.summer.moves).toBe(2);
});

test('depois da prova de 16 de agosto a janela fecha e o mercado volta a ser só de consulta', () => {
  const g = upTo(startSeason(startGame(3), 'normal'), 'cyclassics-hamburg');
  expect(g.summer.open).toBe(false);
  expect(marketModel(g).open).toBe(false);
  const alheio = g.riders.find((r) => r.teamId !== g.playerTeamId && r.teamId !== FREE_TEAM);
  expect(buyRider(g, alheio.id)).toBe(g);
  expect(sellRider(g, activeSquad(g)[0].id)).toBe(g);
});

test('revisão: nunca fica abaixo de 16, acima de 24 nem sem 8 roladores/gregários na janela', () => {
  let g = sanSeb;
  for (const r of activeSquad(g)) {
    const n = sellRider(g, r.id);
    if (n !== g) { g = n; break; }
  }
  expect(activeSquad(g).length).toBeGreaterThanOrEqual(SQUAD_MIN);
  expect(squadProblems(activeSquad(g))).toEqual([]);
  expect(activeSquad(g).length).toBeLessThanOrEqual(SQUAD_MAX);
});

test('revisão: nas rivais ninguém muda duas vezes no mesmo ano civil (inverno + verão)', () => {
  // época 2: inverno (startSeason) + verão (San Sebastián)
  let g = startSeason(startGame(3), 'normal');
  for (let i = 0; i < g.calendar.length; i++) g = finishRace(g, i, playRace(g, i));
  g = newSeason(g);
  const antes = new Map(g.riders.map((r) => [r.id, r.teamId]));
  g = startSeason(g, 'normal');
  const aposInverno = new Map(g.riders.map((r) => [r.id, r.teamId]));
  g = upTo(g, 'san-sebastian');
  const verao = g.riders.filter((r) => r.teamId !== aposInverno.get(r.id) && r.teamId !== g.playerTeamId && aposInverno.get(r.id) !== g.playerTeamId && aposInverno.get(r.id) !== FREE_TEAM);
  const invernoMoved = g.riders.filter((r) => aposInverno.get(r.id) !== antes.get(r.id) && antes.get(r.id) !== FREE_TEAM && antes.get(r.id) !== g.playerTeamId).map((r) => r.id);
  for (const r of verao) expect(invernoMoved).not.toContain(r.id);
}, 400000);

test('janela de verão: no máximo 1 compra por rival', () => {
  const g0 = startSeason(startGame(3), 'normal');
  const g = upTo(g0, 'san-sebastian');
  const comprados = g.riders.filter((r) => {
    const antes = g0.riders.find((x) => x.id === r.id).teamId;
    return antes !== r.teamId && r.teamId !== FREE_TEAM && r.teamId !== g.playerTeamId;
  });
  const porEquipa = {};
  for (const r of comprados) porEquipa[r.teamId] = (porEquipa[r.teamId] ?? 0) + 1;
  for (const n of Object.values(porEquipa)) expect(n).toBeLessThanOrEqual(1);
  expect(COURSES2026.length).toBe(21);
}, 240000);

test('2027 (calendário oficial): San Sebastián é a 31 de julho e a janela abre na mesma depois dela', () => {
  let g = startSeason(startGame(3), 'normal');
  for (let i = 0; i < g.calendar.length; i++) g = finishRace(g, i, playRace(g, i));
  g = startSeason(renewAll(newSeason(g)), 'normal');
  expect(g.calendar.find((c) => c.courseId === 'san-sebastian').date).toBe('2027-07-31');
  g = upTo(g, 'san-sebastian');
  expect(g.date).toBe('2027-07-31');
  expect(g.summer.open).toBe(true);
  const i = g.calendar.findIndex((c) => c.courseId === 'cyclassics-hamburg');
  g = finishRace(g, i, playRace(g, i));
  expect(g.summer.open).toBe(false);
}, 400000);
