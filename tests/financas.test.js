import { startGame, startSeason, finishRace, newSeason, acceptOffer, previewSeasonEnd, availableBudget } from '../src/game';
import { coachOffers, TRAINING_LEVELS, affordableLevels } from '../src/finance';
import { renewAll } from '../src/market';
import { playRace } from './helpers/playRace';

// Joga `n` épocas em automático. `inicial` pode trocar a equipa do jogador (equipa fraca).
function simFinancas(g, n) {
  const out = [];
  for (let e = 0; e < n; e++) {
    g = renewAll(g);
    const afford = affordableLevels(availableBudget(g));
    const level = afford.includes('normal') ? 'normal' : 'basico';
    g = startSeason(renewAll(g), level);
    for (let i = 0; i < g.calendar.length; i++) g = finishRace(g, i, playRace(g, i));
    const prev = previewSeasonEnd(g);
    out.push({ normalPossivel: afford.includes('normal'), basicoPossivel: afford.includes('basico'), reserve: g.finance.reserve, reputation: g.finance.reputation, count: prev.count, repDepois: prev.reputationAfter });
    g = newSeason(g);
    if (g.finance.dismissed) g = acceptOffer(g, g.finance.offers[0].teamId);
  }
  return out;
}

function equipaFraca(seed) {
  let g = startGame(seed);
  const offers = coachOffers(g.teams, g.riders, g.playerTeamId, 0);
  const pior = offers.reduce((a, b) => (b.rank > a.rank ? b : a));
  g = { ...g, finance: { ...g.finance, dismissed: true, offers } };
  return acceptOffer(g, pior.teamId);
}

describe('equilíbrio das finanças (6 épocas, automático)', () => {
  let uae, fraca;
  beforeAll(() => {
    uae = simFinancas(startGame(7), 6);
    fraca = simFinancas(equipaFraca(7), 6);
    // eslint-disable-next-line no-console
    console.log('UAE', JSON.stringify(uae), '\nFRACA', JSON.stringify(fraca));
  }, 600000);

  test('a reserva nunca é negativa e a reputação fica em [0, 100]', () => {
    for (const s of [...uae, ...fraca]) {
      expect(s.reserve).toBeGreaterThanOrEqual(0);
      expect(s.reputation).toBeGreaterThanOrEqual(0);
      expect(s.repDepois).toBeLessThanOrEqual(100);
    }
  });

  test('a UAE cumpre pelo menos 1 objetivo em 5 das 6 épocas', () => {
    expect(uae.filter((s) => s.count >= 1).length).toBeGreaterThanOrEqual(5);
  });

  test('a equipa fraca paga "normal" em pelo menos metade das épocas e "básico" sempre', () => {
    expect(fraca.filter((s) => s.normalPossivel).length).toBeGreaterThanOrEqual(3);
    expect(fraca.every((s) => s.basicoPossivel)).toBe(true);
  });

  test('custos de treino coerentes com a regra', () => {
    expect(TRAINING_LEVELS.basico.cost).toBe(0);
  });
});
