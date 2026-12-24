import { createRngState, nextFloat } from '../src/rng';

const take = (state, n) => Array.from({ length: n }, () => nextFloat(state));

test('mesma semente dá a mesma sequência', () => {
  expect(take(createRngState(42), 10)).toEqual(take(createRngState(42), 10));
});

test('sementes diferentes dão sequências diferentes', () => {
  expect(take(createRngState(1), 10)).not.toEqual(take(createRngState(2), 10));
});

test('valores ficam em [0,1)', () => {
  const s = createRngState(7);
  for (const v of take(s, 1000)) {
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThan(1);
  }
});

test('estado sobrevive a JSON', () => {
  const a = createRngState(99);
  take(a, 5);
  const b = JSON.parse(JSON.stringify(a));
  expect(take(b, 10)).toEqual(take(a, 10));
});
