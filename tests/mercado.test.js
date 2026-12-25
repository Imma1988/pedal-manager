import { startGame, startSeason, finishRace, newSeason, acceptOffer } from '../src/game';
import { teamStrength, payroll } from '../src/finance';
import { activeSquad, squadProblems, renewAll, buyRider, sellRider, topAttr } from '../src/market';
import { marketModel } from '../src/ui/viewmodel';
import { playRace } from './helpers/playRace';

// Comprador automático simples para a UAE: renova, compra até 3 ciclistas por época que melhorem o 7.º melhor, vende o pior se o plantel > 22.
function jogadorAuto(g) {
  g = renewAll(g);
  for (let n = 0; n < 3; n++) {
    const th = activeSquad(g).map(topAttr).sort((a, b) => b - a)[6];
    const alvo = marketModel(g).tabs.others.filter((o) => o.ovr >= th - 2 && !o.reason)[0];
    if (!alvo) break;
    g = buyRider(g, alvo.id, 2);
  }
  while (activeSquad(g).length > 22) {
    const worst = marketModel(g).tabs.sell.filter((r) => !r.reason).sort((a, b) => a.ovr - b.ovr)[0];
    if (!worst) break;
    g = sellRider(g, worst.id);
  }
  return g;
}

function forcas(g) {
  const s = g.teams.filter((t) => t.id !== g.playerTeamId).map((t) => teamStrength(g.riders.filter((r) => r.teamId === t.id)));
  return { max: Math.max(...s), min: Math.min(...s), spread: Math.max(...s) - Math.min(...s) };
}

test('10 épocas com mercado: plantéis válidos, pelotão estável e a UAE gasta a reserva', () => {
  let g = startSeason(startGame(7), 'normal');
  const inicial = forcas(g);
  const hist = [];
  for (let e = 0; e < 10; e++) {
    for (let i = 0; i < g.calendar.length; i++) g = finishRace(g, i, playRace(g, i));
    g = newSeason(g);
    if (g.finance.dismissed) g = acceptOffer(g, g.finance.offers[0].teamId);
    g = jogadorAuto(g);
    const antes = g.finance.reserve;
    g = startSeason(g, g.finance.reserve + g.finance.budget > 20 ? 'normal' : 'basico');
    expect(g.finance.preseason).toBe(false);
    const f = forcas(g);
    const sizes = g.teams.filter((t) => t.id !== g.playerTeamId).map((t) => activeSquad(g, t.id).length);
    hist.push({ e: e + 2, reservaAntes: antes, reservaDepois: g.finance.reserve, ...f, minSize: Math.min(...sizes), maxSize: Math.max(...sizes), moves: g.marketReport.rivals.length, compras: g.marketReport.mine.filter((m) => m.kind === 'in').length, orcamento: g.finance.budget, folha: payroll(activeSquad(g)) });
    for (const t of g.teams) expect(squadProblems(activeSquad(g, t.id))).toEqual([]);
    for (const n of sizes) {
      expect(n).toBeGreaterThanOrEqual(18);
      expect(n).toBeLessThanOrEqual(22);
    }
    expect(g.finance.reserve).toBeGreaterThanOrEqual(0);
    for (const t of g.teams) expect(t.reserve ?? 0).toBeGreaterThanOrEqual(0);
  }
  // eslint-disable-next-line no-console
  console.log('inicial', JSON.stringify(inicial), '\n' + hist.map((h) => JSON.stringify(h)).join('\n'));
  const fim = hist[hist.length - 1];
  // A diferença entre a melhor e a pior rival oscila muito de época para época (medido: 5–13 com inicial 9), por isso mede-se a média.
  const media = hist.reduce((s, h) => s + h.spread, 0) / hist.length;
  expect(media).toBeGreaterThan(inicial.spread * 0.6);
  expect(media).toBeLessThan(inicial.spread * 1.4);
  // Com os bónus dos objetivos (1,5 M€ cada, Normal) a reserva final ronda os 157 M€; sem mercado seriam ~490.
  expect(fim.reservaDepois).toBeLessThan(170);
}, 900000);
