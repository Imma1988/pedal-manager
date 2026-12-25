import { TEAMS2026, buildRiders } from '../src/data/teams2026';
import { ATTRS } from '../src/data/attributes';

const riders = buildRiders();
const of = (t) => riders.filter((r) => r.teamId === t);

test('10 equipas, UAE é a T0, 20 ciclistas cada (200 no total)', () => {
  expect(TEAMS2026).toHaveLength(10);
  expect(TEAMS2026[0].name).toBe('UAE Team Emirates');
  expect(riders).toHaveLength(200);
  for (const t of TEAMS2026) expect(of(t.id)).toHaveLength(20);
});
test('ids únicos no formato T{t}-R{n} e nomes únicos', () => {
  expect(new Set(riders.map((r) => r.id)).size).toBe(200);
  expect(new Set(riders.map((r) => r.name)).size).toBe(200);
  expect(of('T3')[19].id).toBe('T3-R19');
});
test('cada equipa tem composição equilibrada', () => {
  for (const t of TEAMS2026) {
    const n = (type) => of(t.id).filter((r) => r.type === type).length;
    expect(n('trep')).toBeGreaterThanOrEqual(2);
    expect(n('sprint')).toBeGreaterThanOrEqual(1);
    expect(n('clas')).toBeGreaterThanOrEqual(2);
    expect(n('rol') + n('greg')).toBeGreaterThanOrEqual(8);
  }
});
test('atributos em [30, 99] e estrelas ajustadas', () => {
  for (const r of riders) for (const a of ATTRS) { expect(r.attrs[a]).toBeGreaterThanOrEqual(30); expect(r.attrs[a]).toBeLessThanOrEqual(99); }
  const pog = riders.find((r) => r.name === 'Tadej Pogačar');
  expect(pog.teamId).toBe('T0');
  expect(pog.attrs.montanha).toBeGreaterThanOrEqual(95);
});
