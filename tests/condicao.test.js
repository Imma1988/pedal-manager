import { createRace, stepKm, isFinished } from '../src/engine';
import { generateField } from '../src/field';
import { sampleClassic } from '../src/course';

const base = generateField(1).riders;

function withCondition(id, cond) {
  return base.map((r) => (r.id === id ? { ...r, ...cond } : r));
}
function run(riders, seed) {
  const s = createRace({ course: sampleClassic, riders, playerTeamId: 'T0', seed });
  let guard = 0;
  while (!isFinished(s)) {
    stepKm(s);
    if (++guard > 1000) throw new Error('não termina');
  }
  return s;
}

test('sem condição indicada, o ciclista começa com forma 70, fadiga 0 e moral 50', () => {
  const s = createRace({ course: sampleClassic, riders: base, playerTeamId: 'T0', seed: 1 });
  for (const r of s.riders) {
    expect(r.forma).toBe(70);
    expect(r.fadiga).toBe(0);
    expect(r.moral).toBe(50);
  }
});

test('a fadiga baixa a energia à partida', () => {
  const riders = withCondition('T0-R0', { fadiga: 80 });
  const s = createRace({ course: sampleClassic, riders, playerTeamId: 'T0', seed: 1 });
  const r = s.riders.find((x) => x.id === 'T0-R0');
  expect(r.energy).toBeLessThan(85);
  expect(r.energy).toBeGreaterThan(50);
  expect(s.riders.find((x) => x.id === 'T0-R1').energy).toBe(100);
});

test('forma e moral altas, sem fadiga, tornam o mesmo ciclista mais rápido', () => {
  const fit = { forma: 100, fadiga: 0, moral: 100 };
  const poor = { forma: 30, fadiga: 70, moral: 20 };
  let faster = 0;
  const n = 8;
  for (let seed = 1; seed <= n; seed++) {
    const a = run(withCondition('T0-R0', fit), seed).riders.find((x) => x.id === 'T0-R0').timeSec;
    const b = run(withCondition('T0-R0', poor), seed).riders.find((x) => x.id === 'T0-R0').timeSec;
    if (a < b) faster++;
  }
  expect(faster).toBe(n);
});

test('valores fora de 0–100 são limitados', () => {
  const riders = withCondition('T0-R0', { forma: 500, fadiga: -20, moral: -5 });
  const r = createRace({ course: sampleClassic, riders, playerTeamId: 'T0', seed: 1 }).riders.find((x) => x.id === 'T0-R0');
  expect([r.forma, r.fadiga, r.moral]).toEqual([100, 0, 0]);
});
