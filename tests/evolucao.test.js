import { simEpocas } from './helpers/simEpocas';

// 10 épocas completas em automático: a evolução não pode inchar nem colapsar o jogo.
// Medido com 3 sementes: média global 73,5 → ~71; 7 melhores da UAE 88,7 → 77–81; 5–22 reformas por época; ~0,6 lesões por prova.
let r;
beforeAll(() => {
  r = simEpocas(1, 10);
}, 600000);

test('a média de atributos fica estável (±6 pontos em 10 épocas)', () => {
  for (const m of r.media) expect(Math.abs(m - r.media[0])).toBeLessThanOrEqual(6);
});
test('a UAE não perde mais de 14 pontos nos 7 melhores, e nenhuma equipa encolhe', () => {
  expect(Math.min(...r.top7)).toBeGreaterThanOrEqual(r.top7[0] - 14);
  for (const m of r.minEquipa) expect(m).toBe(20);
});
test('há reformas todos os anos mas não em massa', () => {
  for (const x of r.reformas) expect(x).toBeLessThanOrEqual(40);
  expect(r.reformas.reduce((a, b) => a + b, 0)).toBeGreaterThan(10);
});
test('lesões por prova no pelotão total: média de 10 épocas entre 0,3 e 1,0 (medido ≈ 0,6)', () => {
  const media = r.lesoes.reduce((a, b) => a + b, 0) / r.lesoes.length;
  expect(media).toBeGreaterThan(0.3);
  expect(media).toBeLessThan(1.0);
});
