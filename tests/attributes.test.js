import { deriveAttrs, mainAttr, ATTRS, TYPES } from '../src/data/attributes';

test('deriveAttrs é determinístico e fica entre 30 e 99', () => {
  for (const t of TYPES) for (const tier of [1, 2, 3, 4]) {
    const a = deriveAttrs(t, tier);
    expect(a).toEqual(deriveAttrs(t, tier));
    for (const k of ATTRS) { expect(a[k]).toBeGreaterThanOrEqual(30); expect(a[k]).toBeLessThanOrEqual(99); }
  }
});
test('o atributo principal da especialidade é o maior', () => {
  for (const t of TYPES) {
    const a = deriveAttrs(t, 2);
    expect(a[mainAttr(t)]).toBe(Math.max(...ATTRS.map((k) => a[k])));
  }
});
test('escalão 1 é melhor que escalão 4 no atributo principal', () => {
  for (const t of TYPES) expect(deriveAttrs(t, 1)[mainAttr(t)]).toBeGreaterThan(deriveAttrs(t, 4)[mainAttr(t)]);
});
