import { buildRiders, TEAMS2026 } from '../src/data/teams2026';
import { TRAINING_LEVELS, salaryOf, payroll, teamStrength, strengthRanks, budgetForRank, prizeFor, makeObjectives, evaluateObjectives, nextBudget, nextReputation, isDismissed, affordableLevels, coachOffers } from '../src/finance';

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
test('orçamento e prémios', () => {
  expect(budgetForRank(1)).toBe(24);
  expect(budgetForRank(10)).toBeCloseTo(9.6, 5);
  expect(prizeFor(1)).toBe(1);
  expect(prizeFor(10)).toBe(0.05);
  expect(prizeFor(11)).toBe(0);
});
test('objetivos por força da equipa', () => {
  const [a, b] = makeObjectives(1);
  expect(a).toMatchObject({ id: 'top', n: 2 });
  expect(b).toMatchObject({ id: 'wins', n: 2 });
  expect(makeObjectives(3).map((o) => [o.id, o.n])).toEqual([['top', 4], ['wins', 1]]);
  expect(makeObjectives(8).map((o) => [o.id, o.n])).toEqual([['top', 9], ['podium', 1]]);
  expect(makeObjectives(10)[0].n).toBe(10);
  for (const o of makeObjectives(1)) expect(o.text.length).toBeGreaterThan(5);
});
test('avaliação dos objetivos (0, 1 e 2)', () => {
  const o = makeObjectives(1);
  expect(evaluateObjectives(o, { teamRank: 1, wins: 3, podiums: 5 })).toEqual({ met: [true, true], count: 2 });
  expect(evaluateObjectives(o, { teamRank: 2, wins: 1, podiums: 5 })).toEqual({ met: [true, false], count: 1 });
  expect(evaluateObjectives(o, { teamRank: 5, wins: 0, podiums: 0 }).count).toBe(0);
  expect(evaluateObjectives(makeObjectives(8), { teamRank: 9, wins: 0, podiums: 1 }).count).toBe(2);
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
