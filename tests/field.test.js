import { generateField } from '../src/field';

const ATTRS = ['montanha', 'contrarrelogio', 'sprint', 'classicas', 'resistencia', 'descida'];
const score = (r) => (r.attrs.montanha + r.attrs.classicas) / 2;

test('10 equipas com 7 ciclistas e 1 líder cada', () => {
  const f = generateField(1);
  expect(f.teams).toHaveLength(10);
  for (const t of f.teams) {
    expect(t.riderIds).toHaveLength(7);
    const riders = f.riders.filter((r) => r.teamId === t.id);
    expect(riders.filter((r) => r.role === 'lider')).toHaveLength(1);
  }
  expect(f.riders).toHaveLength(70);
});

test('atributos entre 1 e 100 e inteiros', () => {
  for (const r of generateField(3).riders) {
    for (const a of ATTRS) {
      expect(Number.isInteger(r.attrs[a])).toBe(true);
      expect(r.attrs[a]).toBeGreaterThanOrEqual(1);
      expect(r.attrs[a]).toBeLessThanOrEqual(100);
    }
  }
});

test('mesma semente dá o mesmo campo', () => {
  expect(generateField(5)).toEqual(generateField(5));
  expect(generateField(5)).not.toEqual(generateField(6));
});

test('ids únicos', () => {
  const ids = generateField(2).riders.map((r) => r.id);
  expect(new Set(ids).size).toBe(ids.length);
});

test('o líder do jogador tem o 3.º melhor sprint dos outros líderes', () => {
  for (const seed of [1, 2, 3]) {
    const f = generateField(seed, 'T0');
    const outros = f.riders.filter((r) => r.role === 'lider' && r.teamId !== 'T0');
    const terceiro = outros.map((r) => r.attrs.sprint).sort((a, b) => b - a)[2];
    expect(f.riders.find((r) => r.id === 'T0-R0').attrs.sprint).toBe(terceiro);
  }
});

test('líder do jogador é o 2.º, 3.º ou 4.º melhor líder', () => {
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const f = generateField(seed, 'T0');
    const leaders = f.riders.filter((r) => r.role === 'lider').sort((a, b) => score(b) - score(a));
    const pos = leaders.findIndex((r) => r.teamId === 'T0');
    expect(pos).toBeGreaterThanOrEqual(1);
    expect(pos).toBeLessThanOrEqual(3);
  }
});

test('leaderRank escolhe o lugar do líder do jogador entre os líderes', () => {
  const score = (r) => (r.attrs.montanha + r.attrs.classicas) / 2;
  for (const rank of [1, 3, 8]) {
    const f = generateField(4, 'T0', { leaderRank: rank });
    const leaders = f.riders.filter((r) => r.role === 'lider').sort((a, b) => score(b) - score(a));
    expect(leaders[rank - 1].teamId).toBe('T0');
  }
});
