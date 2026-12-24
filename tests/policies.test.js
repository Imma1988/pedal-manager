import { nonePolicy, goodPolicy, badPolicy, runBatch } from '../src/policies';
import { createRace } from '../src/engine';
import { generateField } from '../src/field';
import { sampleClassic } from '../src/course';

const state = (km) => {
  const s = createRace({ course: sampleClassic, riders: generateField(1).riders, playerTeamId: 'T0', seed: 1 });
  s.km = km;
  return s;
};

test('runBatch é determinístico para a mesma baseSeed', () => {
  const a = runBatch({ policy: nonePolicy, n: 3, baseSeed: 100 });
  const b = runBatch({ policy: nonePolicy, n: 3, baseSeed: 100 });
  expect(a).toEqual(b);
  expect(a.winRate).toBeGreaterThanOrEqual(0);
  expect(a.avgPosition).toBeGreaterThanOrEqual(1);
});

test('nonePolicy devolve ordens vazias', () => {
  expect(nonePolicy(state(50))).toEqual({});
});

test('goodPolicy muda o líder para atacar no km da última subida', () => {
  expect(goodPolicy(state(100)).riders['T0-R0']).toBe('seguir');
  expect(goodPolicy(state(188)).riders['T0-R0']).toBe('atacar');
  expect(goodPolicy(state(188)).teams.T0.effort).toBe('alta');
});

test('badPolicy faz o líder atacar cedo e manda os gregários em fuga', () => {
  const o = badPolicy(state(20));
  expect(o.riders['T0-R0']).toBe('atacar');
  expect(o.riders['T0-R3']).toBe('fuga');
});
