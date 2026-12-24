import { kmDelay, DELAY } from '../src/ui/pacing';
import { createSession, tick, resume } from '../src/ui/session';
import { isFinished } from '../src/engine';

const mine = (id) => id.startsWith('T0-');
const ev = (kind, riderId) => ({ km: 50, kind, riderId, text: '', cause: '' });
const d = (events, km = 50) => kmDelay(events, mine, km, 190);

test('km sem eventos passa depressa', () => {
  expect(d([])).toBe(DELAY.quiet);
  expect(DELAY.quiet).toBeLessThan(0.5);
});

test('eventos menores dos rivais ficam a 1 s', () => {
  expect(d([ev('descolou', 'T3-R4')])).toBe(DELAY.minor);
  expect(d([ev('apanhado', 'T3-R4')])).toBe(DELAY.minor);
});

test('ataque, fuga e queda dos rivais abrandam', () => {
  for (const k of ['ataque', 'fuga', 'queda']) expect(d([ev(k, 'T3-R4')])).toBe(DELAY.rival);
  expect(DELAY.rival).toBeGreaterThan(DELAY.minor);
});

test('qualquer evento da minha equipa é o mais lento', () => {
  for (const k of ['descolou', 'apanhado', 'ataque', 'fuga', 'queda']) expect(d([ev(k, 'T0-R1')])).toBe(DELAY.mine);
  expect(DELAY.mine).toBeGreaterThan(DELAY.rival);
});

test('com vários eventos conta o mais importante', () => {
  expect(d([ev('descolou', 'T3-R4'), ev('queda', 'T5-R1'), ev('apanhado', 'T0-R2')])).toBe(DELAY.mine);
  expect(d([ev('descolou', 'T3-R4'), ev('ataque', 'T5-R1')])).toBe(DELAY.rival);
});

test('na parte decisiva (últimos 40 km) nenhum km é mais rápido que o mínimo', () => {
  expect(d([], 149)).toBe(DELAY.quiet);
  expect(d([], 150)).toBe(DELAY.decisiveMin);
  expect(d([ev('descolou', 'T3-R4')], 180)).toBe(DELAY.decisiveMin);
  expect(d([ev('queda', 'T0-R1')], 180)).toBe(DELAY.mine);
});

test('numa corrida real há km rápidos e lentos e o tempo total é razoável', () => {
  const s = createSession({ seed: 1 });
  const mineId = (id) => s.state.riders.find((r) => r.id === id)?.teamId === 'T0';
  const delays = [];
  let guard = 0;
  while (!isFinished(s.state)) {
    const events = tick(s);
    if (s.paused) { resume(s); continue; }
    delays.push(kmDelay(events, mineId, s.state.km, s.state.course.totalKm));
    if (++guard > 1000) throw new Error('não termina');
  }
  expect(Math.min(...delays)).toBe(DELAY.quiet);
  expect(Math.max(...delays)).toBeGreaterThanOrEqual(DELAY.rival);
  const total = delays.reduce((a, b) => a + b, 0);
  expect(total).toBeGreaterThan(120);
  expect(total).toBeLessThan(600);
});
