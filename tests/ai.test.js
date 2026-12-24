import { aiOrders } from '../src/ai';
import { createRace, stepKm, isFinished } from '../src/engine';
import { generateField } from '../src/field';
import { sampleClassic } from '../src/course';

const field = generateField(1);
const race = () => createRace({ course: sampleClassic, riders: field.riders, playerTeamId: 'T0', seed: 1 });
const score = (r) => r.attrs.montanha + r.attrs.classicas;
const leaderOf = (s, teamId) => s.riders.find((r) => r.teamId === teamId && r.role === 'lider');
const bestTeam = (s) => s.riders.filter((r) => r.role === 'lider').sort((a, b) => score(b) - score(a))[0].teamId;

const raceSeed = (seed) => createRace({ course: sampleClassic, riders: field.riders, playerTeamId: 'T0', seed });
const breakers = (s, km) => {
  s.km = km;
  return field.teams.filter((t) => t.id !== 'T0').flatMap((t) => Object.entries(aiOrders(s, t.id).riders).filter(([id, v]) => v === 'fuga' || (v === 'atacar' && s.riders.find((r) => r.id === id).role !== 'lider' ) || (v === 'atacar' && s.km < 160)).map(([id]) => id));
};

test('a fuga não é fixa: o número de fugitivos varia de corrida para corrida e ao longo dos km', () => {
  const sizes = new Set();
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const s = raceSeed(seed);
    for (const km of [3, 10, 20, 30]) sizes.add(breakers(s, km).length);
  }
  expect(sizes.size).toBeGreaterThanOrEqual(5);
  const s = raceSeed(1);
  expect(breakers(s, 3).length).toBeLessThan(10); // não saem todos ao km 3
});

test('a fuga pode sair a meio da corrida, não só no início, e nunca nos últimos 25 km antes da subida', () => {
  const ate = (km0, km1) => {
    let n = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const s = raceSeed(seed);
      for (let km = km0; km < km1; km += 5) n += breakers(s, km).length;
    }
    return n;
  };
  expect(ate(95, 150)).toBeGreaterThan(0);
  expect(ate(165, 190)).toBe(0); // a subida final começa ao km 188
});

test('fugitivos da IA são sobretudo gregários, mas há exceções raras; só saem se tiverem energia', () => {
  let gregarios = 0;
  let outros = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const s = raceSeed(seed);
    for (const km of [10, 40, 80, 120]) {
      for (const id of breakers(s, km)) (s.riders.find((r) => r.id === id).role === 'gregario' ? gregarios++ : outros++);
    }
  }
  expect(outros).toBeGreaterThan(0);
  expect(gregarios).toBeGreaterThan(outros * 8);
  const s = raceSeed(1);
  s.km = 10;
  for (const t of field.teams.filter((x) => x.id !== 'T0')) for (const r of s.riders.filter((x) => x.teamId === t.id)) r.energy = 10;
  expect(field.teams.filter((x) => x.id !== 'T0').flatMap((t) => Object.values(aiOrders(s, t.id).riders)).includes('fuga')).toBe(false);
});

test('o plano da IA é determinístico para a mesma semente', () => {
  for (const seed of [1, 2, 3]) expect(breakers(raceSeed(seed), 25)).toEqual(breakers(raceSeed(seed), 25));
});

test('a equipa do melhor líder põe os outros gregários a controlar', () => {
  const s = race();
  s.km = 50;
  const team = bestTeam(s);
  const o = aiOrders(s, team).riders;
  const gregarios = s.riders.filter((r) => r.teamId === team && r.role === 'gregario');
  expect(gregarios.every((r) => o[r.id] === 'controlar' || o[r.id] === 'fuga')).toBe(true); // quem não está em fuga controla
  expect(gregarios.some((r) => o[r.id] === 'controlar')).toBe(true);
  const outra = bestTeam(s) === 'T1' ? 'T2' : 'T1';
  const o2 = aiOrders(s, outra).riders;
  expect(Object.values(o2).includes('controlar')).toBe(false);
});

test('líder rival ataca no início da última subida com energia 80', () => {
  const s = race();
  s.km = 188;
  leaderOf(s, 'T1').energy = 80;
  expect(aiOrders(s, 'T1').riders[leaderOf(s, 'T1').id]).toBe('atacar');
});

test('líder rival volta a seguir depois da subida', () => {
  const s = race();
  s.km = 194;
  leaderOf(s, 'T1').energy = 80;
  expect(aiOrders(s, 'T1').riders[leaderOf(s, 'T1').id]).toBe('seguir');
});

test('líder rival com energia 30 não ataca', () => {
  const s = race();
  s.km = 188;
  leaderOf(s, 'T1').energy = 30;
  expect(aiOrders(s, 'T1').riders[leaderOf(s, 'T1').id]).toBe('seguir');
});

test('não devolve ordens para equipas inexistentes nem para quem acabou', () => {
  const s = race();
  expect(aiOrders(s, 'T99')).toEqual({});
  while (!isFinished(s)) stepKm(s);
  expect(aiOrders(s, 'T1')).toEqual({});
});
