import { COURSES2026 } from '../src/courses2026';
import { buildRiders, TEAMS2026 } from '../src/data/teams2026';
import { TRAINING_LEVELS, salaryOf, payroll, teamStrength, strengthRanks, budgetForRank, prizeFor, makeObjectives, evaluateObjectives, nextBudget, nextReputation, isDismissed, affordableLevels, coachOffers, OBJECTIVE_LEVELS, LEVEL_EFFECT, objectiveOptions, objectiveEffects } from '../src/finance';

const riders = buildRiders();
const of = (t) => riders.filter((r) => r.teamId === t);
const ranks = strengthRanks(TEAMS2026, riders);

test('níveis de treino', () => {
  expect(Object.keys(TRAINING_LEVELS)).toEqual(['basico', 'normal', 'intensivo']);
  expect(TRAINING_LEVELS.normal).toMatchObject({ cost: 1.5, rate: 1, carry: 0.5 });
  expect(TRAINING_LEVELS.basico).toMatchObject({ cost: 0, rate: 0.7, carry: 0.6 });
  expect(TRAINING_LEVELS.intensivo).toMatchObject({ cost: 3.5, rate: 1.4, carry: 0.4 });
});
test('salário cresce com o nível e fica em [0,1; 2,5]', () => {
  const sal = riders.map(salaryOf);
  expect(Math.min(...sal)).toBeGreaterThanOrEqual(0.1);
  expect(Math.max(...sal)).toBeLessThanOrEqual(2.5);
  const fraco = { attrs: { montanha: 50, sprint: 40, classicas: 40, resistencia: 50, descida: 40, contrarrelogio: 40 } };
  const forte = { attrs: { ...fraco.attrs, montanha: 99 } };
  expect(salaryOf(forte)).toBeGreaterThan(salaryOf(fraco));
});
test('folha salarial da UAE razoável e maior que a da pior equipa', () => {
  const uae = payroll(of('T0'));
  expect(uae).toBeGreaterThan(6);
  expect(uae).toBeLessThan(18);
  const pior = Object.entries(ranks).find(([, r]) => r === 10)[0];
  expect(uae).toBeGreaterThan(payroll(of(pior)));
});
test('força e ranking das equipas', () => {
  expect(ranks.T0).toBe(1);
  expect(Object.values(ranks).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  expect(teamStrength(of('T0'))).toBeGreaterThan(teamStrength(of('T8')));
});
// O calendário tem 21 provas: prémios escalam com 8/N e as contagens dos objetivos com N/8.
const K = (COURSES2026.length + 1) / 8;
const sc = (n) => Math.max(1, Math.round(n * K));
test('orçamento e prémios', () => {
  expect(budgetForRank(1)).toBe(24);
  expect(budgetForRank(10)).toBeCloseTo(9.6, 5);
  expect(prizeFor(1)).toBeCloseTo(1 / K, 10);
  expect(prizeFor(10)).toBeCloseTo(0.05 / K, 10);
  expect(prizeFor(11)).toBe(0);
});
test('objetivos por força da equipa', () => {
  const [a, b] = makeObjectives(1);
  expect(a).toMatchObject({ id: 'top', n: 2 });
  expect(b).toMatchObject({ id: 'wins', n: sc(2) });
  expect(makeObjectives(3).map((o) => [o.id, o.n])).toEqual([['top', 4], ['wins', sc(1)]]);
  expect(makeObjectives(8).map((o) => [o.id, o.n])).toEqual([['top', 9], ['podium', sc(1)]]);
  expect(makeObjectives(10)[0].n).toBe(10);
  for (const o of makeObjectives(1)) expect(o.text.length).toBeGreaterThan(5);
});
test('avaliação dos objetivos (0, 1 e 2)', () => {
  const o = makeObjectives(1);
  expect(evaluateObjectives(o, { teamRank: 1, wins: 20, podiums: 25 })).toEqual({ met: [true, true], count: 2 });
  expect(evaluateObjectives(o, { teamRank: 2, wins: 1, podiums: 25 })).toEqual({ met: [true, false], count: 1 });
  expect(evaluateObjectives(o, { teamRank: 5, wins: 0, podiums: 0 }).count).toBe(0);
  expect(evaluateObjectives(makeObjectives(8), { teamRank: 9, wins: 0, podiums: sc(1) }).count).toBe(2);
});
test('orçamento seguinte, reputação e despedimento', () => {
  expect(nextBudget(24, 2)).toBeCloseTo(27.6, 5);
  expect(nextBudget(24, 1)).toBe(24);
  expect(nextBudget(24, 0)).toBeCloseTo(20.4, 5);
  expect(nextReputation(70, 2)).toBe(80);
  expect(nextReputation(95, 2)).toBe(100);
  expect(nextReputation(70, 1)).toBe(65);
  expect(nextReputation(70, 0)).toBe(50);
  expect(nextReputation(10, 0)).toBe(0);
  expect(isDismissed(30)).toBe(true);
  expect(isDismissed(31)).toBe(false);
});
test('níveis acessíveis', () => {
  expect(affordableLevels(0.5)).toEqual(['basico']);
  expect(affordableLevels(2)).toEqual(['basico', 'normal']);
  expect(affordableLevels(10)).toEqual(['basico', 'normal', 'intensivo']);
  expect(affordableLevels(-3)).toEqual(['basico']);
});
describe('coachOffers', () => {
  test.each([[80], [50], [20]])('3 equipas distintas, nunca a atual, pelo menos uma mais fraca (reputação %i)', (rep) => {
    const o = coachOffers(TEAMS2026, riders, 'T0', rep);
    expect(o).toHaveLength(3);
    expect(new Set(o.map((x) => x.teamId)).size).toBe(3);
    expect(o.map((x) => x.teamId)).not.toContain('T0');
    expect(o.some((x) => x.rank > 1)).toBe(true);
    expect(o).toEqual(coachOffers(TEAMS2026, riders, 'T0', rep));
    for (const x of o) expect(x.budget).toBeCloseTo(budgetForRank(x.rank), 5);
  });
  test('reputação alta recebe equipas mais fortes do que reputação baixa', () => {
    const media = (rep) => coachOffers(TEAMS2026, riders, 'T0', rep).reduce((s, x) => s + x.rank, 0) / 3;
    expect(media(80)).toBeLessThan(media(20));
  });
  test('a equipa mais fraca recebe propostas válidas', () => {
    const pior = Object.entries(ranks).find(([, r]) => r === 10)[0];
    const o = coachOffers(TEAMS2026, riders, pior, 20);
    expect(o).toHaveLength(3);
    expect(o.map((x) => x.teamId)).not.toContain(pior);
  });
  test('a equipa do meio recebe pelo menos uma mais fraca mesmo com reputação alta', () => {
    const meio = Object.entries(ranks).find(([, r]) => r === 5)[0];
    const o = coachOffers(TEAMS2026, riders, meio, 90);
    expect(o.some((x) => x.rank > 5)).toBe(true);
  });
});

test('orçamento seguinte tem teto 30 e piso 5,76', () => {
  expect(nextBudget(28, 2)).toBe(30);
  expect(nextBudget(30, 2)).toBe(30);
  expect(nextBudget(6, 0)).toBe(5.76);
  expect(nextBudget(24, 1)).toBe(24);
});

describe('níveis de objetivo', () => {
  const ids = (o) => o.map((x) => [x.id, x.n]);
  test('sem níveis é igual ao de hoje (normal)', () => {
    for (const k of [1, 4, 8]) {
      const a = makeObjectives(k);
      const b = makeObjectives(k, { top: 'normal', result: 'normal' });
      expect(a).toEqual(b);
      expect(a.map((o) => o.level)).toEqual(['normal', 'normal']);
      expect(a.map((o) => o.slot)).toEqual(['top', 'result']);
    }
  });
  test('top segue n+2 / n / n−1 e respeita [1, 10]', () => {
    const top = (k, level) => makeObjectives(k, { top: level, result: 'normal' })[0].n;
    expect([top(1, 'seguro'), top(1, 'normal'), top(1, 'ambicioso')]).toEqual([4, 2, 1]);
    expect([top(5, 'seguro'), top(5, 'normal'), top(5, 'ambicioso')]).toEqual([8, 6, 5]);
    expect([top(9, 'seguro'), top(9, 'normal'), top(9, 'ambicioso')]).toEqual([10, 10, 9]);
    expect([top(10, 'seguro'), top(10, 'normal'), top(10, 'ambicioso')]).toEqual([10, 10, 9]);
  });
  test('resultado: k=1 vitórias 1/2/3; k=4 pódio/1 vitória/2 vitórias; k=8 top 5/pódio/vitória', () => {
    const res = (k, level) => ids([makeObjectives(k, { top: 'normal', result: level })[1]])[0];
    expect(['seguro', 'normal', 'ambicioso'].map((l) => res(1, l))).toEqual([['wins', sc(1)], ['wins', sc(2)], ['wins', sc(3)]]);
    expect(['seguro', 'normal', 'ambicioso'].map((l) => res(4, l))).toEqual([['podium', sc(1)], ['wins', sc(1)], ['wins', sc(2)]]);
    expect(['seguro', 'normal', 'ambicioso'].map((l) => res(8, l))).toEqual([['top5', sc(1)], ['podium', sc(1)], ['wins', sc(1)]]);
  });
  test('nível inválido cai em normal', () => {
    expect(makeObjectives(3, { top: 'turbo', result: undefined })).toEqual(makeObjectives(3));
  });
  test('objectiveOptions devolve 3+3 opções com efeito calculado', () => {
    const o = objectiveOptions(1);
    expect(o.top).toHaveLength(3);
    expect(o.result).toHaveLength(3);
    expect(o.top.map((x) => x.level)).toEqual(OBJECTIVE_LEVELS);
    const [seguro, normal, amb] = o.result;
    expect(seguro.effect).toEqual({ metRep: 3, metBudget: 0.045, metBonus: 0.5, failRep: -6, failBudget: -0.045 });
    expect(normal.effect).toEqual({ metRep: 5, metBudget: 0.075, metBonus: 1.5, failRep: -10, failBudget: -0.075 });
    expect(amb.effect.metRep).toBe(8);
    expect(amb.effect.failRep).toBe(-13);
    expect(amb.effect.metBonus).toBe(3.5);
    expect(amb.effect.metBudget).toBeCloseTo(0.12, 5);
    expect(amb.effect.failBudget).toBeCloseTo(-0.0975, 5);
    expect(LEVEL_EFFECT.normal).toEqual({ gain: 1, loss: 1, bonus: 1.5 });
  });
  test('evaluateObjectives avalia top5', () => {
    const o = makeObjectives(8, { top: 'normal', result: 'seguro' });
    expect(evaluateObjectives(o, { teamRank: 9, wins: 0, podiums: 0, top5: sc(1) })).toEqual({ met: [true, true], count: 2 });
    expect(evaluateObjectives(o, { teamRank: 9, wins: 0, podiums: 0, top5: 0 }).met).toEqual([true, false]);
  });
  test('tudo normal equivale a nextReputation/nextBudget', () => {
    const o = makeObjectives(1);
    for (const met of [[true, true], [true, false], [false, true], [false, false]]) {
      const count = met.filter(Boolean).length;
      const e = objectiveEffects(o, met);
      expect(70 + e.reputation).toBe(nextReputation(70, count));
      expect(24 * e.budgetFactor).toBeCloseTo(nextBudget(24, count), 5);
    }
  });
  test('misturas de níveis', () => {
    const o = makeObjectives(1, { top: 'ambicioso', result: 'normal' });
    const e = objectiveEffects(o, [true, false]);
    expect(e.reputation).toBe(8 - 10);
    expect(e.budgetFactor).toBeCloseTo(1 + 0.12 - 0.075, 5);
    expect(e.bonus).toBe(3.5);
    const s = objectiveEffects(makeObjectives(1, { top: 'seguro', result: 'seguro' }), [false, false]);
    expect(s).toMatchObject({ reputation: -12, bonus: 0 });
    expect(s.budgetFactor).toBeCloseTo(1 - 0.09, 5);
  });
});
