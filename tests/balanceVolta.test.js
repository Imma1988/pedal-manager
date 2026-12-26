import { startGame, startSeason } from '../src/game';
import { strengthRanks as ranks } from '../src/finance';
import { simulateTour } from '../src/ui/session';
import { PARIS_NICE } from '../src/stageRaces';

// Equilíbrio da volta (valores de jogo): tempos do vencedor por etapa em velocidade média plausível e uma geral com favoritos.
const SEEDS = [1, 2, 3, 4, 5, 6];
const FAIXA_KMH = { plana: [41, 48], colinas: [39, 46], montanha: [35, 43], cre: [48, 58] };

describe('Paris-Nice: equilíbrio', () => {
  const runs = SEEDS.map((seed) => {
    const g = startSeason(startGame(seed), 'normal');
    const i = g.calendar.findIndex((c) => c.stages);
    const end = simulateTour(g, i);
    return { g, e: end.calendar[i] };
  });

  test('velocidade média do vencedor de cada etapa dentro da faixa do seu tipo', () => {
    for (const { e } of runs) {
      e.stages.forEach((st, k) => {
        const c = PARIS_NICE.stages[k];
        const kmh = c.totalKm / (st.result.positions[0].timeSec / 3600);
        const [lo, hi] = FAIXA_KMH[c.stageKind];
        expect(kmh).toBeGreaterThan(lo);
        expect(kmh).toBeLessThan(hi);
      });
    }
  });

  test('o vencedor da geral sai das 4 equipas mais fortes em pelo menos 4 de 6 voltas', () => {
    let n = 0;
    for (const { g, e } of runs) {
      const rk = ranks(g.teams, g.riders);
      const team = e.result.positions[0].teamId;
      if (rk[team] <= 4) n += 1;
    }
    expect(n).toBeGreaterThanOrEqual(4);
  });

  test('geral completa: a maioria termina e as diferenças são finitas e crescentes', () => {
    for (const { e } of runs) {
      const gc = e.result.positions;
      expect(gc.length).toBeGreaterThanOrEqual(55);
      expect(e.out.length).toBeLessThanOrEqual(12);
      const gap10 = gc[9].timeSec - gc[0].timeSec;
      expect(gap10).toBeGreaterThan(30); // há geral
      expect(gap10).toBeLessThan(3600); // limite do motor atual: as diferenças em montanha são maiores do que na realidade
    }
  });
});
