import { createRace, stepKm, isFinished } from '../src/engine';
import { aiOrders } from '../src/ai';
import { generateField } from '../src/field';
import { buildCourse, sampleClassic } from '../src/course';

const field = generateField(1);

function fullRace(seed) {
  const s = createRace({ course: sampleClassic, riders: field.riders, playerTeamId: 'T0', seed });
  while (!isFinished(s)) {
    const riders = {};
    for (const t of field.teams) Object.assign(riders, aiOrders(s, t.id).riders);
    stepKm(s, { riders });
  }
  return s;
}

test('todos os eventos têm text e cause não vazios', () => {
  const s = fullRace(1);
  expect(s.log.length).toBeGreaterThan(70);
  for (const e of s.log) {
    expect(e.text.length).toBeGreaterThan(0);
    expect(e.cause.length).toBeGreaterThan(0);
  }
});

test('descolou menciona a energia e o troço', () => {
  const eventos = [1, 2, 3].flatMap((seed) => fullRace(seed).log.filter((e) => e.kind === 'descolou'));
  expect(eventos.length).toBeGreaterThan(0);
  for (const e of eventos) expect(e.cause).toMatch(/energia \d+ (no|na|nas) /);
});

test('apanhado indica quem puxou', () => {
  const flat = buildCourse('plano', [{ type: 'plano', km: 60, gradient: 0 }]);
  const same = { montanha: 60, contrarrelogio: 60, sprint: 60, classicas: 60, resistencia: 60, descida: 60 };
  const riders = field.riders.map((r) => ({ ...r, attrs: { ...same } }));
  const s = createRace({ course: flat, riders, playerTeamId: 'T0', seed: 1 });
  const puxam = Object.fromEntries(['R2', 'R3', 'R4', 'R5', 'R6'].map((n) => [`T1-${n}`, 'controlar']));
  for (let km = 0; km < 60; km++) {
    stepKm(s, { riders: { ...puxam, 'T0-R2': km < 15 ? 'fuga' : 'poupar' } });
  }
  const apanhados = s.log.filter((e) => e.kind === 'apanhado');
  expect(apanhados.length).toBeGreaterThan(0);
  expect(apanhados.some((e) => /puxado por .+/.test(e.cause))).toBe(true);
});

test('sem eventos repetidos do mesmo tipo por ciclista e km', () => {
  for (const seed of [1, 2, 3]) {
    const chaves = fullRace(seed).log.map((e) => `${e.riderId}@${e.km}@${e.kind}`);
    expect(new Set(chaves).size).toBe(chaves.length);
  }
});

test('o relato diz o troço em português', () => {
  // A IA já quase não ataca (chega à subida sem energia): o ataque vem de uma ordem minha.
  const s = createRace({ course: sampleClassic, riders: field.riders, playerTeamId: 'T0', seed: 1 });
  stepKm(s, { riders: { 'T0-R0': 'atacar' } });
  const ataques = s.log.filter((e) => e.kind === 'ataque');
  expect(ataques.length).toBeGreaterThan(0);
  expect(ataques[0].text).toMatch(/^Km \d+: .+ ataca (no|na|nas) /);
});
