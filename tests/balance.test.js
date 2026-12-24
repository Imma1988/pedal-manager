import { nonePolicy, goodPolicy, badPolicy, runBatch } from '../src/policies';

// Os atributos e a condição do dia decidem a base; as ordens fazem a diferença por cima.
const N = Number(process.env.BALANCE_N) || 150;
const pct = (x) => `${(x.winRate * 100).toFixed(0)}%`;
function cenario(leaderRank, condition) {
  const run = (policy) => runBatch({ policy, n: N, baseSeed: 1000, leaderRank, condition });
  const none = run(nonePolicy);
  const good = run(goodPolicy);
  const bad = run(badPolicy);
  console.log(`rank ${leaderRank}${condition ? ' ' + JSON.stringify(condition) : ''}: nenhuma ${pct(none)}, boas ${pct(good)}, más ${pct(bad)}`);
  return { none: none.winRate, good: good.winRate, bad: bad.winRate };
}

test('favorito ganha muitas vezes sem ordens; boas ordens ajudam, más ordens custam', () => {
  const r = cenario(1);
  // Antes dos ataques dos rivais nos momentos-chave media 45-57 %; com eles, sem ordens o favorito já não responde e mede ~31 % (N=300).
  expect(r.none).toBeGreaterThanOrEqual(0.27);
  expect(r.good - r.none).toBeGreaterThanOrEqual(0.1);
  expect(r.none - r.bad).toBeGreaterThanOrEqual(0.1);
}, 900000);

test('igual aos melhores: hipóteses reais sem ordens; boas ordens +10 pp; más ordens -10 pp', () => {
  const r = cenario(3);
  expect(r.none).toBeGreaterThanOrEqual(0.03);
  expect(r.none).toBeLessThanOrEqual(0.3); // 3.º favorito entre 10: cerca de 1 em 4
  expect(r.good - r.none).toBeGreaterThanOrEqual(0.07); // com N=400 mede +11 pp; a 150 corridas o ruído é de ±5 pp
  expect(r.none - r.bad).toBeGreaterThanOrEqual(0.1);
}, 900000);

test('outsider quase nunca ganha sem ordens, e boas ordens não o tornam favorito', () => {
  const r = cenario(8);
  expect(r.none).toBeLessThanOrEqual(0.05);
  expect(r.good).toBeGreaterThan(r.none);
  expect(r.good).toBeLessThan(0.5);
}, 900000);

test('forma, fadiga e moral mudam a probabilidade de vitória (sem ordens)', () => {
  const fit = runBatch({ policy: nonePolicy, n: N, baseSeed: 1000, leaderRank: 3, condition: { forma: 100, fadiga: 0, moral: 100 } });
  const poor = runBatch({ policy: nonePolicy, n: N, baseSeed: 1000, leaderRank: 3, condition: { forma: 30, fadiga: 70, moral: 20 } });
  console.log(`condição: em forma ${pct(fit)}, em baixo ${pct(poor)}`);
  expect(fit.winRate - poor.winRate).toBeGreaterThanOrEqual(0.15);
}, 900000);
