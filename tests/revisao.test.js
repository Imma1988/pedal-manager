import { createRace, stepKm, isFinished } from '../src/engine';
import { generateField } from '../src/field';
import { buildCourse, sampleClassic } from '../src/course';

const field = generateField(1);
const mk = (seed, course = sampleClassic) => createRace({ course, riders: field.riders, playerTeamId: 'T0', seed });

test('uma ordem dada no km em que o ciclista se descola aparece no relato', () => {
  const probe = mk(3);
  let found = null;
  while (!isFinished(probe) && !found) {
    stepKm(probe);
    found = probe.log.find((e) => e.kind === 'descolou' && probe.riders.find((r) => r.id === e.riderId).role === 'gregario');
  }
  expect(found).toBeTruthy();
  const s = mk(3);
  while (s.km < found.km) stepKm(s);
  expect(s.km).toBe(found.km);
  stepKm(s, { riders: { [found.riderId]: 'fuga' } });
  expect(s.log.some((e) => e.kind === 'fuga' && e.riderId === found.riderId)).toBe(true);
});

test('troços fracionários são simulados com o seu tipo de terreno', () => {
  const course = buildCourse('fracionário', [
    { type: 'plano', km: 10.5, gradient: 0 },
    { type: 'subida', km: 1.5, gradient: 9 },
    { type: 'plano', km: 5, gradient: 0 },
    { type: 'final', km: 3, gradient: 0 },
  ]);
  const s = mk(1, course);
  const seen = new Set();
  while (!isFinished(s)) {
    // o troço em que o passo termina tem de ser o do km percorrido: nunca saltar a subida
    const before = s.km;
    stepKm(s);
    if (before >= 10.5 && before < 12) seen.add(before);
  }
  // o passo que cruza o km 10,5 pára na fronteira, por isso há um passo a começar em 10,5
  expect([...seen]).toContain(10.5);
  expect(s.km).toBeCloseTo(course.totalKm, 6);
});
