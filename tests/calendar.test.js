import { RACE_DATES, RACE_DATES_2027, raceDate, dayOf, daysBetween, yearOf, windowAt, shiftYear } from '../src/calendar';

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

test('as 22 datas das provas (21 clássicas e a volta) estão por ordem e dentro de 2026', () => {
  const dates = Object.values(RACE_DATES);
  expect(dates).toHaveLength(22);
  expect(RACE_DATES['il-lombardia']).toBe('2026-10-10');
  expect(RACE_DATES['gp-quebec']).toBe('2026-09-11');
  expect(RACE_DATES['gp-montreal']).toBe('2026-09-13');
  expect([...dates].sort()).toEqual(dates);
  for (const d of dates) expect(d.startsWith('2026-')).toBe(true);
});

test('shiftYear muda o ano mantendo mês e dia', () => {
  expect(shiftYear('2026-10-10', 2028)).toBe('2028-10-10');
});

test('2027: as 21 datas oficiais do calendário UCI WorldTour 2027, por ordem e dentro de 2027', () => {
  const d = Object.values(RACE_DATES_2027);
  expect(Object.keys(RACE_DATES_2027)).toEqual(Object.keys(RACE_DATES));
  expect([...d].sort()).toEqual(d);
  expect(RACE_DATES_2027['cadel-evans-great-ocean-road']).toBe('2027-01-31');
  expect(RACE_DATES_2027['omloop-het-nieuwsblad']).toBe('2027-02-27');
  expect(RACE_DATES_2027['milano-sanremo']).toBe('2027-03-20');
  expect(RACE_DATES_2027['ronde-van-vlaanderen']).toBe('2027-04-04');
  expect(RACE_DATES_2027['san-sebastian']).toBe('2027-07-31');
  expect(RACE_DATES_2027['cyclassics-hamburg']).toBe('2027-08-15');
  expect(RACE_DATES_2027['il-lombardia']).toBe('2027-10-09');
  for (const x of d) expect(x.startsWith('2027-')).toBe(true);
});

test('raceDate: 2026 e 2027 são as datas oficiais; depois mantém o dia da semana da prova de 2027', () => {
  expect(raceDate('milano-sanremo', 2026)).toBe('2026-03-21');
  expect(raceDate('milano-sanremo', 2027)).toBe('2027-03-20');
  const dow = (iso) => new Date(`${iso}T00:00:00Z`).getUTCDay();
  for (const id of Object.keys(RACE_DATES)) {
    for (const y of [2028, 2029, 2030, 2035]) {
      const d = raceDate(id, y);
      expect(d.startsWith(`${y}-`)).toBe(true);
      expect(dow(d)).toBe(dow(RACE_DATES_2027[id]));
      expect(Math.abs(daysBetween(shiftYear(RACE_DATES_2027[id], y), d))).toBeLessThanOrEqual(3);
    }
  }
});
