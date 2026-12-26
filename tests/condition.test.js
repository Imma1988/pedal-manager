import { restDays, afterRace, INJURY_DAYS_PER_RACE } from '../src/condition';

const r = (o = {}) => ({ id: 'x', fadiga: 40, forma: 70, moral: 50, lesao: 0, ...o });
const ctx = { carry: 0.5, formaBonus: 0 };

test('0 dias não altera nada', () => {
  expect(restDays(r({ lesao: 5 }), 0, ctx)).toEqual(r({ lesao: 5 }));
});

test('14 dias com carry 0,5 deixam a fadiga em cerca de metade', () => {
  const out = restDays(r({ fadiga: 60 }), 14, ctx);
  expect(Math.abs(out.fadiga - 30)).toBeLessThanOrEqual(1);
});

test('a forma sobe com fadiga baixa e desce com fadiga alta, sempre em [30, 100]', () => {
  const up = restDays(r({ fadiga: 0, forma: 60 }), 20, ctx);
  expect(up.forma).toBeGreaterThan(60);
  const down = restDays(r({ fadiga: 80, forma: 70 }), 20, { carry: 1, formaBonus: 0 });
  expect(down.forma).toBeLessThan(70);
  for (const o of [up, down]) {
    expect(o.forma).toBeGreaterThanOrEqual(30);
    expect(o.forma).toBeLessThanOrEqual(100);
  }
});

test('a moral regressa a 50', () => {
  expect(restDays(r({ moral: 80 }), 30, ctx).moral).toBeLessThan(80);
  expect(restDays(r({ moral: 20 }), 30, ctx).moral).toBeGreaterThan(20);
});

test('a lesão desce em dias e nunca abaixo de 0', () => {
  expect(restDays(r({ lesao: 12 }), 5, ctx).lesao).toBe(7);
  expect(restDays(r({ lesao: 12 }), 20, ctx).lesao).toBe(0);
});

test('afterRace: desgaste soma à fadiga e a moral depende do resultado', () => {
  const win = afterRace(r({ fadiga: 10 }), { spent: 100, position: 1, raced: true });
  expect(win.fadiga).toBeGreaterThan(10);
  expect(win.moral).toBe(58);
  expect(afterRace(r(), { spent: 0, position: 3, raced: true }).moral).toBe(55);
  expect(afterRace(r(), { spent: 0, position: 8, raced: true }).moral).toBe(53);
  expect(afterRace(r(), { spent: 0, position: 30, raced: true }).moral).toBe(49);
  expect(afterRace(r(), { spent: 0, position: null, raced: false }).moral).toBe(49.5);
});

test('lesões duram INJURY_DAYS_PER_RACE dias por prova', () => {
  expect(INJURY_DAYS_PER_RACE).toBe(10);
});
