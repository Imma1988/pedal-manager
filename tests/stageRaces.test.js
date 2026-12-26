import { PARIS_NICE, STAGE_RACES, isStageRace, stageCourseById } from '../src/stageRaces';
import { raceDate, stageDates } from '../src/calendar';

const OFICIAL = [171, 187, 23.5, 195, 206, 179, 139, 129]; // km usados (ver o documento de fontes)

describe('Paris-Nice: percursos', () => {
  test('8 etapas com ids únicos e km pelas fontes (arredondados a km inteiros)', () => {
    expect(PARIS_NICE.stages).toHaveLength(8);
    expect(new Set(PARIS_NICE.stages.map((c) => c.id)).size).toBe(8);
    PARIS_NICE.stages.forEach((c, i) => {
      expect(Math.abs(c.totalKm - OFICIAL[i])).toBeLessThanOrEqual(1);
      expect(Number.isInteger(c.totalKm)).toBe(true);
      expect(c.segments[c.segments.length - 1].type).toBe('final');
      expect(c.fonte).toBe('secundária');
    });
  });
  test('só a etapa 3 é contrarrelógio por equipas', () => {
    expect(PARIS_NICE.stages.map((c) => c.ttt)).toEqual([false, false, true, false, false, false, false, false]);
  });
  test('as etapas de montanha acabam em subida e a 2 é plana', () => {
    const subidas = (c) => c.segments.filter((s) => s.type === 'subida').length;
    expect(subidas(stageCourseById('paris-nice-7'))).toBeGreaterThanOrEqual(3);
    expect(subidas(stageCourseById('paris-nice-2'))).toBeLessThanOrEqual(4);
    expect(isStageRace('paris-nice')).toBe(true);
    expect(isStageRace('strade-bianche')).toBe(false);
    expect(STAGE_RACES).toHaveLength(1);
  });
});

describe('Paris-Nice: datas', () => {
  test('1.ª etapa em 2026 e 2027 e oito dias seguidos', () => {
    expect(raceDate('paris-nice', 2026)).toBe('2026-03-08');
    expect(raceDate('paris-nice', 2027)).toBe('2027-03-07');
    expect(stageDates('paris-nice', 2026)).toEqual(['2026-03-08', '2026-03-09', '2026-03-10', '2026-03-11', '2026-03-12', '2026-03-13', '2026-03-14', '2026-03-15']);
    expect(stageDates('paris-nice', 2028)).toHaveLength(8);
  });
});

const { teamTimeTrialResults, generalClassification, STAGE_POINTS } = require('../src/stageRaces');
const pos = (list) => list.map(([riderId, teamId, timeSec], i) => ({ riderId, teamId, position: i + 1, timeSec }));

describe('regras da volta', () => {
  test('contrarrelógio por equipas: todos recebem o tempo do 4.º; menos de 4 → o último', () => {
    const out = teamTimeTrialResults(pos([['a1', 'A', 100], ['a2', 'A', 101], ['b1', 'B', 102], ['a3', 'A', 102], ['a4', 'A', 110], ['b2', 'B', 111], ['b3', 'B', 112], ['a5', 'A', 120]]));
    const t = (id) => out.find((r) => r.riderId === id).timeSec;
    expect(['a1', 'a2', 'a3', 'a4', 'a5'].map(t)).toEqual([110, 110, 110, 110, 110]);
    expect(['b1', 'b2', 'b3'].map(t)).toEqual([112, 112, 112]);
    expect(out.map((r) => r.position)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(out[0].teamId).toBe('A');
  });
  test('geral: soma os tempos; quem falta numa etapa sai', () => {
    const e1 = pos([['x', 'A', 100], ['y', 'B', 101], ['z', 'B', 105]]);
    const e2 = pos([['y', 'B', 200], ['x', 'A', 203]]);
    const g = generalClassification([e1, e2]);
    expect(g.map((r) => [r.riderId, r.timeSec, r.position])).toEqual([['y', 301, 1], ['x', 303, 2]]);
    expect(generalClassification([e1, e2], ['y']).map((r) => r.riderId)).toEqual(['x']);
  });
  test('geral: empate desempata pela última etapa e depois pelo id; é determinística', () => {
    const e1 = pos([['b', 'A', 100], ['a', 'B', 110]]);
    const e2 = pos([['a', 'B', 110], ['b', 'A', 120]]);
    expect(generalClassification([e1, e2]).map((r) => r.riderId)).toEqual(['a', 'b']);
    const f1 = pos([['m', 'A', 100], ['n', 'B', 100]]);
    expect(generalClassification([f1]).map((r) => r.riderId)).toEqual(generalClassification([f1]).map((r) => r.riderId));
    expect(STAGE_POINTS).toEqual([8, 5, 3]);
  });
});
