import { createRace, stepKm, isFinished } from '../src/engine';
import { generateField } from '../src/field';
import { buildCourse, sampleClassic } from '../src/course';

const flat = buildCourse('plano', [{ type: 'plano', km: 60, gradient: 0 }]);
const climb = buildCourse('subida', [{ type: 'subida', km: 8, gradient: 8 }]);

// Campo uniforme: todos com atributos 60, para isolar o efeito das ordens.
function uniform(overrides = {}) {
  const same = { montanha: 60, contrarrelogio: 60, sprint: 60, classicas: 60, resistencia: 60, descida: 60 };
  return generateField(1).riders.map((r) => ({ ...r, attrs: { ...same, ...(overrides[r.id] || {}) } }));
}
const race = (course, riders = uniform(), seed = 1) => createRace({ course, riders, playerTeamId: 'T0', seed });
const rider = (s, id) => s.riders.find((r) => r.id === id);
const steps = (s, n, orders) => {
  for (let i = 0; i < n; i++) stepKm(s, i === 0 ? orders : {});
};
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

test('ordem desconhecida é ignorada', () => {
  const s = race(flat);
  stepKm(s, { riders: { 'T0-R0': 'voar' } });
  expect(rider(s, 'T0-R0').order).toBe('seguir');
});

test('ordem que não é do papel do ciclista é ignorada', () => {
  const s = race(flat);
  stepKm(s, { riders: { 'T0-R3': 'atacar' } });
  expect(rider(s, 'T0-R3').order).toBe('proteger');
});

test('ordem para id inexistente ou ciclista que acabou não dá erro', () => {
  const s = race(flat);
  expect(() => stepKm(s, { riders: { XX: 'atacar' } })).not.toThrow();
  while (!isFinished(s)) stepKm(s);
  expect(() => stepKm(s, { riders: { 'T0-R0': 'atacar' } })).not.toThrow();
  expect(rider(s, 'T0-R0').order).toBe('seguir');
});

test('líder em atacar abre diferença ao pelotão numa subida', () => {
  const s = race(climb, uniform({ 'T0-R0': { montanha: 95 } }));
  steps(s, 5, { riders: { 'T0-R0': 'atacar' } });
  const others = s.riders.filter((r) => r.id !== 'T0-R0').map((r) => r.timeSec);
  expect(median(others) - rider(s, 'T0-R0').timeSec).toBeGreaterThan(20);
  expect(s.log.some((e) => e.kind === 'ataque' && e.riderId === 'T0-R0')).toBe(true);
});

test('gregário em fuga sai do grupo e gera evento fuga', () => {
  const s = race(flat);
  steps(s, 5, { riders: { 'T0-R2': 'fuga' } });
  const others = s.riders.filter((r) => r.id !== 'T0-R2').map((r) => r.timeSec);
  expect(median(others) - rider(s, 'T0-R2').timeSec).toBeGreaterThan(5);
  expect(s.log.some((e) => e.kind === 'fuga' && e.riderId === 'T0-R2')).toBe(true);
});

test('poupar gasta menos energia do que controlar em 20 km de plano', () => {
  const a = race(flat);
  const b = race(flat);
  steps(a, 20, { riders: { 'T0-R3': 'poupar' } });
  steps(b, 20, { riders: { 'T0-R3': 'controlar' } });
  expect(rider(a, 'T0-R3').energy).toBeGreaterThan(rider(b, 'T0-R3').energy);
});

test('esforço da equipa alta gasta mais energia do que baixa', () => {
  const controlar = Object.fromEntries(['R2', 'R3', 'R4', 'R5', 'R6'].map((n) => [`T0-${n}`, 'controlar']));
  const avgEnergy = (s) => s.riders.filter((r) => r.teamId === 'T0').reduce((n, r) => n + r.energy, 0) / 7;
  const a = race(flat);
  const b = race(flat);
  steps(a, 20, { riders: controlar, teams: { T0: { effort: 'alta' } } });
  steps(b, 20, { riders: controlar, teams: { T0: { effort: 'baixa' } } });
  expect(avgEnergy(a)).toBeLessThan(avgEnergy(b));
});

test('a ordem persiste nos km seguintes', () => {
  const s = race(sampleClassic);
  stepKm(s, { riders: { 'T0-R0': 'atacar' } });
  steps(s, 5);
  expect(rider(s, 'T0-R0').order).toBe('atacar');
});

test('o pelotão deixa o atacante ir na 1.ª metade e persegue-o na 2.ª', () => {
  const s = race(flat);
  const gapNow = () => median(s.riders.filter((r) => r.id !== 'T0-R0').map((r) => r.timeSec)) - rider(s, 'T0-R0').timeSec;
  steps(s, 30, { riders: { 'T0-R0': 'atacar' } });
  const g30 = gapNow();
  expect(g30).toBeGreaterThan(60); // sem perseguição o atacante abre diferença
  steps(s, 25);
  expect(gapNow() - g30).toBeLessThan(0.15 * g30); // a perseguição trava o crescimento da diferença
});

test('um ciclista isolado e atrasado fecha a diferença ao pelotão', () => {
  const s = race(flat);
  rider(s, 'T0-R2').timeSec = 20;
  steps(s, 55);
  const others = s.riders.filter((r) => r.id !== 'T0-R2').map((r) => r.timeSec);
  expect(rider(s, 'T0-R2').timeSec - median(others)).toBeLessThan(8);
});
