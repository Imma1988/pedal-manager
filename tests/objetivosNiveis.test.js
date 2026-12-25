import { startGame, startSeason, finishRace, newSeason, acceptOffer, previewSeasonEnd, availableBudget } from '../src/game';
import { coachOffers, affordableLevels } from '../src/finance';
import { renewAll } from '../src/market';
import { playRace } from './helpers/playRace';

// 10 épocas automáticas com um nível de objetivos fixo; devolve, por época, quantos objetivos foram cumpridos.
function sim(g, n, levels) {
  const out = [];
  for (let e = 0; e < n; e++) {
    g = renewAll(g);
    const level = affordableLevels(availableBudget(g)).includes('normal') ? 'normal' : 'basico';
    g = startSeason(renewAll(g), level, levels);
    for (let i = 0; i < g.calendar.length; i++) g = finishRace(g, i, playRace(g, i));
    const prev = previewSeasonEnd(g);
    out.push({ met: prev.count, total: prev.objectives.length, reserve: g.finance.reserve, rep: prev.reputationAfter });
    g = newSeason(g);
    if (g.finance.dismissed) g = acceptOffer(g, g.finance.offers[0].teamId);
  }
  return out;
}

function equipaFraca(seed) {
  let g = startGame(seed);
  const offers = coachOffers(g.teams, g.riders, g.playerTeamId, 0);
  const pior = offers.reduce((a, b) => (b.rank > a.rank ? b : a));
  return acceptOffer({ ...g, finance: { ...g.finance, dismissed: true, offers } }, pior.teamId);
}

describe('calibração dos níveis de objetivo (10 épocas, automático)', () => {
  let uae, fraca;
  beforeAll(() => {
    uae = sim(startGame(7), 10, { top: 'ambicioso', result: 'ambicioso' });
    fraca = sim(equipaFraca(7), 10, { top: 'seguro', result: 'seguro' });
    // eslint-disable-next-line no-console
    console.log('UAE ambicioso', JSON.stringify(uae.map((s) => `${s.met}/${s.total}`)), 'FRACA seguro', JSON.stringify(fraca.map((s) => `${s.met}/${s.total}`)));
  }, 900000);

  const taxa = (arr) => arr.reduce((a, s) => a + s.met, 0) / arr.reduce((a, s) => a + s.total, 0);

  test('a UAE cumpre pelo menos metade dos objetivos Ambiciosos', () => expect(taxa(uae)).toBeGreaterThanOrEqual(0.5));
  test('uma equipa fraca cumpre mais de metade dos objetivos Seguros', () => expect(taxa(fraca)).toBeGreaterThan(0.5));
  test('reserva nunca negativa e reputação em [0, 100]', () => {
    for (const s of [...uae, ...fraca]) {
      expect(s.reserve).toBeGreaterThanOrEqual(0);
      expect(s.rep).toBeGreaterThanOrEqual(0);
      expect(s.rep).toBeLessThanOrEqual(100);
    }
  });
});
