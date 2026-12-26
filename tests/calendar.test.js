import { RACE_DATES, dayOf, daysBetween, yearOf, windowAt, shiftYear } from '../src/calendar';

test('daysBetween conta os dias entre duas datas', () => {
  expect(daysBetween('2026-03-21', '2026-03-25')).toBe(4);
  expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
  expect(dayOf('2026-01-01')).toBe(1);
});

test('yearOf: a época 1 é 2026', () => {
  expect(yearOf(1)).toBe(2026);
  expect(yearOf(3)).toBe(2028);
});

test('janela de verão de 1 a 15 de agosto', () => {
  expect(windowAt('2026-08-01')).toBe('summer');
  expect(windowAt('2026-08-10')).toBe('summer');
  expect(windowAt('2026-08-16')).toBeNull();
  expect(windowAt('2026-03-21')).toBeNull();
});

test('as 21 datas das provas estão por ordem e dentro de 2026', () => {
  const dates = Object.values(RACE_DATES);
  expect(dates).toHaveLength(21);
  expect(RACE_DATES['il-lombardia']).toBe('2026-10-10');
  expect(RACE_DATES['gp-quebec']).toBe('2026-09-11');
  expect(RACE_DATES['gp-montreal']).toBe('2026-09-13');
  expect([...dates].sort()).toEqual(dates);
  for (const d of dates) expect(d.startsWith('2026-')).toBe(true);
});

test('shiftYear muda o ano mantendo mês e dia', () => {
  expect(shiftYear('2026-10-10', 2028)).toBe('2028-10-10');
});
