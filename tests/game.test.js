import { startGame, currentRace, raceField, raceSeed, finishRace, standings, isSeasonOver, newSeason, playerSuggestion, POINTS, FATIGUE } from '../src/game';
import { playRace } from './helpers/playRace';

const media = (g) => g.riders.reduce((a, r) => a + r.fadiga, 0) / g.riders.length;

test('startGame é determinista e serializável', () => {
  const a = startGame(5);
  expect(startGame(5)).toEqual(a);
  expect(JSON.parse(JSON.stringify(a))).toEqual(a);
  expect(a.calendar).toHaveLength(8);
  expect(a.calendar[0].courseId).toBe('strade-bianche');
  expect(a.version).toBe(3);
  expect(a.riders).toHaveLength(200);
  expect(a.teams[0].name).toBe('UAE Team Emirates');
  for (const t of a.teams) expect(t.riderIds).toHaveLength(20);
  for (const r of a.riders) {
    expect(r).toMatchObject({ forma: 70, fadiga: 0, moral: 50 });
    expect(r.role).toBeUndefined();
  }
  expect(a.season).toBe(1);
  expect(a.playerTeamId).toBe('T0');
});

test('currentRace devolve a primeira prova por fazer e raceField o plantel do jogo', () => {
  const g = startGame(1);
  const r = currentRace(g);
  expect(r.index).toBe(0);
  expect(r.course.id).toBe('strade-bianche');
  expect(r.seed).toBe(raceSeed(g, 0));
  const f = raceField(g, 0);
  expect(f.riders).toHaveLength(70);
  for (const t of f.teams) {
    expect(t.riderIds).toHaveLength(7);
    expect(f.riders.filter((r) => r.teamId === t.id && r.role === 'lider')).toHaveLength(1);
  }
});

test('raceField usa a convocatória válida do jogador e recorre à sugestão se for inválida', () => {
  const g = startGame(1);
  const sug = playerSuggestion(g, 0);
  const mine = g.riders.filter((r) => r.teamId === 'T0');
  const outro = mine.find((r) => !sug.riderIds.includes(r.id));
  const custom = { riderIds: [...sug.riderIds.slice(0, 6), outro.id], leaderId: outro.id };
  const f = raceField(g, 0, custom);
  const meus = f.riders.filter((r) => r.teamId === 'T0');
  expect(meus.map((r) => r.id).sort()).toEqual([...custom.riderIds].sort());
  expect(meus.find((r) => r.role === 'lider').id).toBe(outro.id);
  const f2 = raceField(g, 0, { riderIds: ['x'], leaderId: 'x' });
  expect(f2.riders.filter((r) => r.teamId === 'T0').map((r) => r.id).sort()).toEqual([...sug.riderIds].sort());
});

test('quem não corre recupera: a fadiga baixa para metade', () => {
  const g = startGame(1);
  const fora = g.riders.find((r) => r.teamId === 'T0' && !playerSuggestion(g, 0).riderIds.includes(r.id));
  fora.fadiga = 40;
  const g2 = finishRace(g, 0, playRace(g, 0));
  expect(g2.riders.find((r) => r.id === fora.id).fadiga).toBe(20);
});

test('a classificação tem 200 ciclistas com nome', () => {
  const st = standings(startGame(1));
  expect(st.riders).toHaveLength(200);
  expect(st.riders.every((r) => r.name)).toBe(true);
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
  expect(n.riders).toHaveLength(200);
  expect(n.retired.length + n.riders.filter((r) => g.riders.some((x) => x.id === r.id)).length).toBe(200);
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

describe('treino, lesões e reforma no jogo', () => {
  const { allRiders } = require('../src/game');
  test('startGame v3 traz os campos de progressão', () => {
    const g = startGame(1);
    expect(g.version).toBe(3);
    expect(g.retired).toEqual([]);
    for (const r of g.riders) {
      expect(r).toMatchObject({ foco: 'auto', lesao: 0 });
      expect(r.potencial).toBeDefined();
      expect(r.reforma).toBeGreaterThanOrEqual(35);
    }
  });
  test('uma queda pode lesionar: o lesionado deixa de ser sugerido e a lesão desce com as provas', () => {
    const g = startGame(2);
    const state = playRace(g, 0);
    state.log.push(...state.riders.map((r) => ({ km: 5, kind: 'queda', riderId: r.id })));
    const g2 = finishRace(g, 0, state);
    const lesionados = g2.riders.filter((r) => r.lesao > 0);
    expect(lesionados.length).toBeGreaterThan(0);
    expect(g2.calendar[0].result.progress.injuries.length).toBe(lesionados.length);
    const mine = g2.riders.find((r) => r.id === playerSuggestion(g2, 1).leaderId);
    mine.lesao = 2;
    expect(playerSuggestion(g2, 1).riderIds).not.toContain(mine.id);
    const g3 = finishRace(g2, 1, playRace(g2, 1));
    expect(g3.riders.find((r) => r.id === mine.id).lesao).toBe(1);
    expect(g3.calendar[1].result.positions.some((p) => p.riderId === mine.id)).toBe(false);
  });
  test('um jovem com foco evolui ao longo das provas e o ganho fica registado', () => {
    let g = startGame(3);
    const jovem = g.riders.find((r) => r.teamId === 'T0' && 2026 - r.born <= 23);
    jovem.foco = 'montanha';
    jovem.potencial.montanha = jovem.attrs.montanha + 10;
    const antes = jovem.attrs.montanha;
    const gains = [];
    for (let i = 0; i < 4; i++) {
      g = finishRace(g, i, playRace(g, i));
      gains.push(...g.calendar[i].result.progress.gains.filter((x) => x.riderId === jovem.id));
    }
    expect(g.riders.find((r) => r.id === jovem.id).attrs.montanha).toBeGreaterThanOrEqual(antes);
    for (const x of gains) expect(x.to).toBeGreaterThan(x.from);
  });
  test('newSeason envelhece, reforma, limpa lesões e mantém 20 por equipa', () => {
    let g = startGame(4);
    g.riders.find((r) => r.id === 'T1-R19').lesao = 3;
    g = newSeason({ ...g, season: 12 });
    expect(g.season).toBe(13);
    expect(g.riders.every((r) => r.lesao === 0)).toBe(true);
    for (const t of g.teams) {
      expect(t.riderIds).toHaveLength(20);
      expect(new Set(t.riderIds).size).toBe(20);
    }
    expect(g.report.retired.length).toBeGreaterThan(0);
    expect(g.report.rookies).toHaveLength(g.report.retired.length);
    expect(allRiders(g).length).toBe(200 + g.retired.length);
  });
  test('depois de reformas a classificação e os resultados antigos continuam a resolver nomes', () => {
    let g = startGame(5);
    g = finishRace(g, 0, playRace(g, 0));
    g = newSeason({ ...g, season: 12, calendar: g.calendar });
    expect(() => standings(g)).not.toThrow();
  });
});
