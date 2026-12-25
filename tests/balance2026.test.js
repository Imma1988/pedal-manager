// Equilíbrio por prova (lento: corre ~640 corridas completas).
// Medido em 2026-12-25 com N=100 e ordens por omissão (vitória% rank1 / rank8; tempo do vencedor):
//   strade-bianche 37/0 4.99h · milano-sanremo 29/0 6.84h · ronde-van-vlaanderen 34/2 6.28h
//   paris-roubaix 8/1 5.57h · amstel-gold-race 25/1 5.82h · fleche-wallonne 37/2 4.94h
//   liege-bastogne-liege 40/1 6.11h · il-lombardia 22/1 5.80h
// Os limites abaixo deixam folga para o ruído de N=40.
import { medida } from './helpers/medida';

const ALVO_H = {
  'strade-bianche': 5.0,
  'milano-sanremo': 6.6,
  'ronde-van-vlaanderen': 6.2,
  'paris-roubaix': 5.4,
  'amstel-gold-race': 5.8,
  'fleche-wallonne': 4.9,
  'liege-bastogne-liege': 6.1,
  'il-lombardia': 5.8,
};
const N = 40;

describe.each(Object.keys(ALVO_H))('equilíbrio 2026: %s', (id) => {
  let forte;
  let fraco;
  beforeAll(() => {
    forte = medida(id, 1, N);
    fraco = medida(id, 8, N);
  }, 900000);

  test('o melhor líder acaba claramente melhor que o 8.º', () => {
    expect(forte.pos).toBeLessThan(fraco.pos - 4);
  });
  test('o melhor líder está no top 10 com frequência e não ganha sempre', () => {
    expect(forte.top10).toBeGreaterThanOrEqual(0.45);
    expect(forte.win).toBeLessThanOrEqual(0.7);
  });
  test('o líder fraco quase nunca ganha', () => {
    expect(fraco.win).toBeLessThanOrEqual(0.1);
  });
  test('o tempo do vencedor aproxima-se do real (±15 %)', () => {
    expect(Math.abs(forte.winnerH / ALVO_H[id] - 1)).toBeLessThanOrEqual(0.15);
  });
  test('o último atrasa-se menos de 70 min (percentil 90)', () => {
    expect(forte.p90LateMin).toBeLessThanOrEqual(70);
    expect(fraco.p90LateMin).toBeLessThanOrEqual(70);
  });
});
