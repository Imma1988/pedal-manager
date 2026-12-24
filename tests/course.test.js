import { buildCourse, segmentAt, keyMoments, lastClimbStart, sampleClassic } from '../src/course';

const mini = () =>
  buildCourse('mini', [
    { type: 'plano', km: 10, gradient: 0 },
    { type: 'subida', km: 5, gradient: 8 },
    { type: 'final', km: 0.4, gradient: 0 },
  ]);

test('totalKm soma os troços', () => {
  expect(mini().totalKm).toBeCloseTo(15.4);
  expect(sampleClassic.totalKm).toBe(200);
});

test('segmentAt devolve o troço certo nas fronteiras', () => {
  const c = mini();
  expect(segmentAt(c, 0).type).toBe('plano');
  expect(segmentAt(c, 9.99).type).toBe('plano');
  expect(segmentAt(c, 10).type).toBe('subida');
  expect(segmentAt(c, 15).type).toBe('final');
  expect(segmentAt(c, 15.4).type).toBe('final');
  expect(segmentAt(c, 99).type).toBe('final');
});

test('keyMoments inclui totalKm-30 e 2 km antes da subida dura', () => {
  const m = keyMoments(sampleClassic);
  expect(m).toContain(170);
  expect(m).toContain(186);
});

test('keyMoments ordenados e sem repetidos', () => {
  const c = buildCourse('dup', [
    { type: 'plano', km: 34, gradient: 0 },
    { type: 'subida', km: 8, gradient: 8 },
    { type: 'plano', km: 20, gradient: 0 },
  ]);
  expect(keyMoments(c)).toEqual([32]);
  const m = keyMoments(sampleClassic);
  expect([...m].sort((a, b) => a - b)).toEqual(m);
  expect(new Set(m).size).toBe(m.length);
});

test('troço final fracionário (0.4 km) é aceite', () => {
  const c = mini();
  expect(c.segments[2].km).toBe(0.4);
  expect(segmentAt(c, 15.2).type).toBe('final');
});

test('subida com gradient menor que 6 não é momento-chave', () => {
  const c = buildCourse('suave', [
    { type: 'plano', km: 60, gradient: 0 },
    { type: 'subida', km: 5, gradient: 4 },
  ]);
  expect(keyMoments(c)).toEqual([35]);
});

test('lastClimbStart devolve o km do início da última subida', () => {
  expect(lastClimbStart(sampleClassic)).toBe(188);
  expect(lastClimbStart(mini())).toBe(10);
});
