import { createRace, stepKm, isFinished, groups, results, energyFactor } from '../src/engine';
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

test('cada ciclista acumula o desgaste da corrida em `spent`, sem saturar como a energia', () => {
  const s = runToEnd(newRace(1));
  for (const r of s.riders) expect(r.spent).toBeGreaterThan(0);
  // a energia acaba quase toda a 0, mas o desgaste varia entre ciclistas
  const gastos = s.riders.map((r) => r.spent);
  expect(Math.max(...gastos) - Math.min(...gastos)).toBeGreaterThan(10);
  expect(JSON.parse(JSON.stringify(s)).riders[0].spent).toBe(s.riders[0].spent);
});

const comSubida = (gradient, extraKm = 0) =>
  buildCourse('s', [
    { type: 'plano', km: 20 + extraKm, gradient: 0 },
    { type: 'subida', km: 8, gradient },
    { type: 'final', km: 2, gradient: 0 },
  ]);
const tempoMedio = (course) => {
  const s = runToEnd(newRace(3, { course }));
  return s.riders.reduce((a, r) => a + r.timeSec, 0) / s.riders.length;
};
const gastoMedio = (course) => {
  const s = runToEnd(newRace(3, { course }));
  return s.riders.reduce((a, r) => a + r.spent, 0) / s.riders.length;
};

test('uma subida suave faz-se mais depressa e gasta menos do que uma dura', () => {
  expect(tempoMedio(comSubida(4))).toBeLessThan(tempoMedio(comSubida(8)));
  expect(tempoMedio(comSubida(8))).toBeLessThan(tempoMedio(comSubida(12)));
  expect(gastoMedio(comSubida(4))).toBeLessThan(gastoMedio(comSubida(8)));
});

test('o ritmo de uma corrida longa é mais poupado: gasta menos por km do que uma curta', () => {
  const plana = (km) => buildCourse('p', [{ type: 'plano', km: km - 2, gradient: 0 }, { type: 'final', km: 2, gradient: 0 }]);
  expect(gastoMedio(plana(300)) / 300).toBeLessThan(gastoMedio(plana(100)) / 100);
});

test('course.pace escala as velocidades do percurso (1 = valores base)', () => {
  const normal = comSubida(8);
  const rapido = { ...normal, pace: 1.25 };
  const razao = tempoMedio(normal) / tempoMedio(rapido);
  expect(razao).toBeGreaterThan(1.15);
  expect(razao).toBeLessThan(1.35);
});

describe('aviso de cansaço do meu líder', () => {
  // Percurso duro e comprido: o líder esgota-se com qualquer plantel.
  const duro = buildCourse('duro', [
    { type: 'colinas', km: 100, gradient: 2 },
    { type: 'subida', km: 6, gradient: 9 },
    { type: 'colinas', km: 100, gradient: 2 },
    { type: 'subida', km: 6, gradient: 9 },
    { type: 'colinas', km: 48, gradient: 2 },
  ]);
  const tired = (seed) => runToEnd(newRace(seed, { course: duro })).log.filter((e) => e.kind === 'cansaco');

  test('avisa uma só vez, só o meu líder, quando a energia desce de 40', () => {
    let found = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const ev = tired(seed);
      expect(ev.length).toBeLessThanOrEqual(1);
      for (const e of ev) {
        found++;
        expect(e.riderId).toBe('T0-R0');
        expect(e.text).toMatch(/sem pernas|cansad|energia/i);
        expect(e.cause).toMatch(/40/);
      }
    }
    expect(found).toBeGreaterThan(0);
  });
});

describe('cansaço igual para todos os papéis', () => {
  test('piso de 80 % a energia 0 e 100 % a partir de 40', () => {
    expect(energyFactor(100)).toBe(1);
    expect(energyFactor(40)).toBe(1);
    expect(energyFactor(0)).toBeCloseTo(0.8, 5);
    expect(energyFactor(20)).toBeGreaterThan(energyFactor(0));
    expect(energyFactor(20)).toBeLessThan(1);
  });
});
