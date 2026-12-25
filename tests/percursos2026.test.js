import { COURSES2026 } from '../src/courses2026';
import { createSession, tick, resume } from '../src/ui/session';
import { isFinished, results } from '../src/engine';

function corre(course, seed) {
  const s = createSession({ seed, course });
  const pausas = [];
  let guard = 0;
  while (!isFinished(s.state)) {
    tick(s);
    if (s.paused) {
      pausas.push(s.state.km);
      resume(s);
    }
    if (++guard > 3000) throw new Error(`${course.id} não termina`);
  }
  return { s, pausas };
}

describe.each(COURSES2026.map((c) => [c.id, c]))('%s', (_id, course) => {
  test('termina sem exceção, com poucas pausas e 70 resultados', () => {
    const { s, pausas } = corre(course, 3);
    expect(results(s.state)).toHaveLength(70);
    expect(pausas.length).toBeLessThanOrEqual(4 + course.moments.length + 20);
    expect(pausas).toContain(course.totalKm - 30);
    for (const m of course.moments) expect(pausas).toContain(m.km);
  });
});

test('Sanremo e Roubaix: o vencedor vem do grupo da frente em alguma das sementes', () => {
  for (const id of ['milano-sanremo', 'paris-roubaix']) {
    const course = COURSES2026.find((c) => c.id === id);
    const gaps = [1, 2, 3].map((seed) => {
      const r = results(corre(course, seed).s.state);
      return r[1].timeSec - r[0].timeSec;
    });
    expect(Math.min(...gaps)).toBeLessThan(20);
  }
});
