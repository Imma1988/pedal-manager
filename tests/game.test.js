import { startGame, currentRace, raceField, raceSeed, finishRace, standings, isSeasonOver, newSeason, POINTS, FATIGUE } from '../src/game';
import { playRace } from './helpers/playRace';

const media = (g) => g.riders.reduce((a, r) => a + r.fadiga, 0) / g.riders.length;

test('startGame é determinista e serializável', () => {
  const a = startGame(5);
  expect(startGame(5)).toEqual(a);
  expect(JSON.parse(JSON.stringify(a))).toEqual(a);
  expect(a.calendar).toHaveLength(8);
  expect(a.calendar[0].courseId).toBe('strade-bianche');
  expect(a.riders).toHaveLength(70);
  for (const r of a.riders) expect(r).toMatchObject({ forma: 70, fadiga: 0, moral: 50 });
  expect(a.season).toBe(1);
  expect(a.playerTeamId).toBe('T0');
});

test('currentRace devolve a primeira prova por fazer e raceField o plantel do jogo', () => {
  const g = startGame(1);
  const r = currentRace(g);
  expect(r.index).toBe(0);
  expect(r.course.id).toBe('strade-bianche');
  expect(r.seed).toBe(raceSeed(g, 0));
  expect(raceField(g).riders).toBe(g.riders);
});

test('raceSeed difere por prova e por época', () => {
  const g = startGame(1);
  expect(raceSeed(g, 0)).not.toBe(raceSeed(g, 1));
  expect(raceSeed(g, 0)).not.toBe(raceSeed({ ...g, season: 2 }, 0));
});

test('finishRace regista resultado e pontos, e não altera o jogo original', () => {
  const g = startGame(1);
  const state = playRace(g, 0);
  const g2 = finishRace(g, 0, state);
  expect(g2).not.toBe(g);
  expect(g.calendar[0].done).toBe(false); // o original fica intacto (o jogo só muda em finishRace)
  expect(media(g)).toBe(0);
  expect(g2.calendar[0].done).toBe(true);
  expect(g2.calendar[0].result.positions).toHaveLength(70);
  expect(currentRace(g2).index).toBe(1);

  const st = standings(g2);
  expect(st.riders[0].points).toBe(25);
  expect(st.riders[0].wins).toBe(1);
  const totalPts = st.teams.reduce((a, t) => a + t.points, 0);
  expect(totalPts).toBe(POINTS.reduce((a, b) => a + b, 0));
  expect(st.teams).toHaveLength(10);
});

test('finishRace repetido para a mesma prova é ignorado', () => {
  const g = startGame(2);
  const state = playRace(g, 0);
  const g2 = finishRace(g, 0, state);
  expect(finishRace(g2, 0, state)).toBe(g2);
  expect(standings(g2).riders[0].points).toBe(25);
});

test('a fadiga sobe para todos (rivais incluídos) e fica limitada', () => {
  const g = startGame(3);
  const g2 = finishRace(g, 0, playRace(g, 0));
  const rivais = g2.riders.filter((r) => r.teamId !== 'T0');
  expect(rivais.some((r) => r.fadiga > 0)).toBe(true);
  expect(media(g2)).toBeGreaterThan(0);
  for (const r of g2.riders) {
    expect(r.fadiga).toBeGreaterThanOrEqual(0);
    expect(r.fadiga).toBeLessThanOrEqual(FATIGUE.max);
  }
});

test('depois de 8 corridas seguidas ninguém fica inutilizável e a época acaba', () => {
  let g = startGame(4);
  let piorMedia = 0;
  for (let i = 0; i < 8; i++) {
    g = finishRace(g, i, playRace(g, i));
    piorMedia = Math.max(piorMedia, media(g));
    for (const r of g.riders) expect(r.fadiga).toBeLessThanOrEqual(FATIGUE.max);
  }
  expect(piorMedia).toBeLessThanOrEqual(50);
  expect(isSeasonOver(g)).toBe(true);
  expect(currentRace(g)).toBeNull();

  const n = newSeason(g);
  expect(n.season).toBe(2);
  expect(n.calendar.every((c) => !c.done && c.result === null)).toBe(true);
  expect(n.riders.every((r) => r.fadiga === 0)).toBe(true);
  expect(n.riders.map((r) => r.id)).toEqual(g.riders.map((r) => r.id));
  expect(n.seed).toBe(g.seed);
  expect(standings(n).riders[0].points).toBe(0);
  expect(currentRace(n).index).toBe(0);
  expect(isSeasonOver(g)).toBe(true); // newSeason não altera o original
});

test('a fadiga acompanha o desgaste de cada ciclista', () => {
  const g = startGame(6);
  const fake = { riders: g.riders.map((r, i) => ({ id: r.id, energy: 0, spent: i === 0 ? 150 : 50 })), ...{} };
  // resultados mínimos: o motor real não é preciso para este teste
  const state = playRace(g, 0);
  state.riders = state.riders.map((r) => {
    const f = fake.riders.find((x) => x.id === r.id);
    return { ...r, energy: f.energy, spent: f.spent };
  });
  const g2 = finishRace(g, 0, state);
  const a = g2.riders.find((r) => r.id === g.riders[0].id);
  const b = g2.riders.find((r) => r.id === g.riders[1].id);
  expect(a.fadiga).toBeGreaterThan(b.fadiga);
  expect(a.fadiga).toBe(Math.round(FATIGUE.perSpent * 150));
});
