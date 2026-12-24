import { createRace, stepKm, isFinished, groups, results } from '../src/engine';
import { generateField } from '../src/field';
import { buildCourse, sampleClassic } from '../src/course';

const field = generateField(1);

function newRace(seed = 1, { course = sampleClassic, riders = field.riders } = {}) {
  return createRace({ course, riders, playerTeamId: 'T0', seed });
}
function runToEnd(state) {
  let guard = 0;
  while (!isFinished(state)) {
    stepKm(state);
    if (++guard > 1000) throw new Error('a corrida não termina');
  }
  return state;
}

test('mesma semente dá o mesmo resultado', () => {
  expect(results(runToEnd(newRace(7)))).toEqual(results(runToEnd(newRace(7))));
});

test('a corrida termina e todos têm tempo', () => {
  const r = results(runToEnd(newRace(1)));
  expect(r).toHaveLength(70);
  for (const x of r) {
    expect(Number.isFinite(x.timeSec)).toBe(true);
    expect(x.timeSec).toBeGreaterThan(0);
  }
  expect(r.map((x) => x.position)).toEqual(Array.from({ length: 70 }, (_, i) => i + 1));
});

test('o relato tem um evento chegada por ciclista', () => {
  const s = runToEnd(newRace(2));
  const chegadas = s.log.filter((e) => e.kind === 'chegada');
  expect(chegadas).toHaveLength(70);
  expect(new Set(chegadas.map((e) => e.riderId)).size).toBe(70);
});

test('ciclista sem energia continua a avançar', () => {
  const s = newRace(3);
  s.riders[0].energy = 0;
  const before = s.riders[0].timeSec;
  stepKm(s);
  expect(s.riders[0].timeSec).toBeGreaterThan(before);
  expect(Number.isFinite(s.riders[0].timeSec)).toBe(true);
  runToEnd(s);
  expect(s.riders[0].finished).toBe(true);
});

test('percurso com último troço de 0.4 km termina', () => {
  const c = buildCourse('frac', [
    { type: 'plano', km: 10, gradient: 0 },
    { type: 'final', km: 0.4, gradient: 0 },
  ]);
  const s = runToEnd(newRace(4, { course: c }));
  expect(s.km).toBeCloseTo(10.4);
  expect(results(s)).toHaveLength(70);
});

test('equipa com 5 ciclistas corre', () => {
  const riders = field.riders.filter((r) => !(r.teamId === 'T3' && (r.id.endsWith('R5') || r.id.endsWith('R6'))));
  expect(riders).toHaveLength(68);
  const s = runToEnd(newRace(5, { riders }));
  expect(results(s)).toHaveLength(68);
});

test('estado sobrevive a JSON a meio da corrida', () => {
  const a = newRace(6);
  while (a.km < 100) stepKm(a);
  const b = JSON.parse(JSON.stringify(a));
  expect(results(runToEnd(b))).toEqual(results(runToEnd(a)));
});

test('groups agrupa por proximidade de tempo e o primeiro tem gapSec 0', () => {
  const s = newRace(8);
  stepKm(s);
  const g = groups(s);
  expect(g[0].gapSec).toBe(0);
  expect(g.reduce((n, x) => n + x.riderIds.length, 0)).toBe(70);
});

test('o melhor trepador acaba em média melhor do que o pior, nas mesmas condições', () => {
  const base = { montanha: 60, contrarrelogio: 60, sprint: 60, classicas: 60, resistencia: 60, descida: 60 };
  let somaA = 0;
  let somaB = 0;
  const N = 200;
  for (let seed = 1; seed <= N; seed++) {
    const riders = field.riders.map((r) => ({ ...r, attrs: { ...r.attrs } }));
    riders.find((r) => r.id === 'T1-R2').attrs = { ...base, montanha: 90 };
    riders.find((r) => r.id === 'T1-R3').attrs = { ...base, montanha: 40 };
    const res = results(runToEnd(newRace(seed, { riders })));
    somaA += res.find((x) => x.riderId === 'T1-R2').position;
    somaB += res.find((x) => x.riderId === 'T1-R3').position;
  }
  expect(somaA / N).toBeLessThan(somaB / N);
});
