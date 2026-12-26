import { COURSES2026 } from '../src/courses2026';
import { RACE_DATES, daysBetween } from '../src/calendar';
import { renewAll } from '../src/market';
import { startGame, startSeason, availableBudget, acceptOffer, currentRace, raceField, raceSeed, finishRace, standings, isSeasonOver, newSeason, playerSuggestion, POINTS, FATIGUE } from '../src/game';
import { playRace } from './helpers/playRace';

const begin = (seed) => startSeason(startGame(seed), 'normal');
const media = (g) => g.riders.reduce((a, r) => a + r.fadiga, 0) / g.riders.length;

test('startGame é determinista e serializável', () => {
  const a = startGame(5);
  expect(startGame(5)).toEqual(a);
  expect(JSON.parse(JSON.stringify(a))).toEqual(a);
  expect(a.calendar).toHaveLength(COURSES2026.length);
  expect(a.calendar[0].courseId).toBe('cadel-evans-great-ocean-road');
  expect(a.version).toBe(7);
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
  const g = begin(1);
  const r = currentRace(g);
  expect(r.index).toBe(0);
  expect(r.course.id).toBe('cadel-evans-great-ocean-road');
  expect(r.seed).toBe(raceSeed(g, 0));
  const f = raceField(g, 0);
  expect(f.riders).toHaveLength(70);
  for (const t of f.teams) {
    expect(t.riderIds).toHaveLength(7);
    expect(f.riders.filter((r) => r.teamId === t.id && r.role === 'lider')).toHaveLength(1);
  }
});

test('raceField usa a convocatória válida do jogador e recorre à sugestão se for inválida', () => {
  const g = begin(1);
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

test('quem não corre recupera: 14 dias de intervalo baixam a fadiga para metade', () => {
  const g = begin(1);
  g.date = '2026-01-18'; // 14 dias antes da 1.ª prova (1 fev)
  const fora = g.riders.find((r) => r.teamId === 'T0' && !playerSuggestion(g, 0).riderIds.includes(r.id));
  fora.fadiga = 40;
  const g2 = finishRace(g, 0, playRace(g, 0));
  expect(g2.riders.find((r) => r.id === fora.id).fadiga).toBe(20);
});

test('a classificação tem 200 ciclistas com nome', () => {
  const st = standings(begin(1));
  expect(st.riders).toHaveLength(200);
  expect(st.riders.every((r) => r.name)).toBe(true);
});

test('raceSeed difere por prova e por época', () => {
  const g = begin(1);
  expect(raceSeed(g, 0)).not.toBe(raceSeed(g, 1));
  expect(raceSeed(g, 0)).not.toBe(raceSeed({ ...g, season: 2 }, 0));
});

test('finishRace regista resultado e pontos, e não altera o jogo original', () => {
  const g = begin(1);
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
  const g = begin(2);
  const state = playRace(g, 0);
  const g2 = finishRace(g, 0, state);
  expect(finishRace(g2, 0, state)).toBe(g2);
  expect(standings(g2).riders[0].points).toBe(25);
});

test('a fadiga sobe para todos (rivais incluídos) e fica limitada', () => {
  const g = begin(3);
  const g2 = finishRace(g, 0, playRace(g, 0));
  const rivais = g2.riders.filter((r) => r.teamId !== 'T0');
  expect(rivais.some((r) => r.fadiga > 0)).toBe(true);
  expect(media(g2)).toBeGreaterThan(0);
  for (const r of g2.riders) {
    expect(r.fadiga).toBeGreaterThanOrEqual(0);
    expect(r.fadiga).toBeLessThanOrEqual(FATIGUE.max);
  }
});

test('depois de todas as corridas seguidas ninguém fica inutilizável e a época acaba', () => {
  let g = begin(4);
  let piorMedia = 0;
  for (let i = 0; i < COURSES2026.length; i++) {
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
  const g = begin(6);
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
  test('startGame v6 traz os campos de progressão', () => {
    const g = startGame(1);
    expect(g.version).toBe(7);
    expect(g.retired).toEqual([]);
    for (const r of g.riders) {
      expect(r).toMatchObject({ foco: 'auto', lesao: 0 });
      expect(r.potencial).toBeDefined();
      expect(r.reforma).toBeGreaterThanOrEqual(35);
    }
  });
  test('uma queda pode lesionar: o lesionado deixa de ser sugerido e a lesão desce com as provas', () => {
    const g = begin(2);
    const state = playRace(g, 0);
    state.log.push(...state.riders.map((r) => ({ km: 5, kind: 'queda', riderId: r.id })));
    const g2 = finishRace(g, 0, state);
    const lesionados = g2.riders.filter((r) => r.lesao > 0);
    expect(lesionados.length).toBeGreaterThan(0);
    expect(g2.calendar[0].result.progress.injuries.length).toBe(lesionados.length);
    const mine = g2.riders.find((r) => r.id === playerSuggestion(g2, 1).leaderId);
    mine.lesao = 30;
    expect(playerSuggestion(g2, 1).riderIds).not.toContain(mine.id);
    const g3 = finishRace(g2, 1, playRace(g2, 1));
    // a lesão desce os dias que passam entre as duas provas
    expect(g3.riders.find((r) => r.id === mine.id).lesao).toBe(30 - daysBetween(g2.calendar[0].date, g2.calendar[1].date));
    expect(g3.calendar[1].result.positions.some((p) => p.riderId === mine.id)).toBe(false);
  });
  test('um jovem com foco evolui ao longo das provas e o ganho fica registado', () => {
    let g = begin(3);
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
    let g = begin(4);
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
    let g = begin(5);
    g = finishRace(g, 0, playRace(g, 0));
    g = newSeason({ ...g, season: 12, calendar: g.calendar });
    expect(() => standings(g)).not.toThrow();
  });
});

describe('finanças no jogo', () => {
  const { prizeFor, payroll, budgetForRank, TRAINING_LEVELS } = require('../src/finance');
  const fakeResult = (g, index, t0Positions) => {
    const g2 = JSON.parse(JSON.stringify(g));
    g2.calendar[index].done = true;
    g2.calendar[index].result = { positions: t0Positions.map((p, i) => ({ riderId: `T0-R${i}`, teamId: 'T0', position: p, timeSec: p })), progress: { gains: [], injuries: [] } };
    return g2;
  };
  test('startGame traz as finanças iniciais da UAE', () => {
    const f = startGame(1).finance;
    expect(f).toMatchObject({ budget: 24, reserve: 0, level: 'normal', reputation: 70, preseason: true, dismissed: false, offers: [] });
    expect(f.objectives.map((o) => [o.id, o.n])).toEqual([['top', 2], ['wins', 5]]);
  });
  test('finishRace antes da pré-época devolve o mesmo jogo', () => {
    const g = startGame(1);
    const g2 = startSeason(g, 'normal');
    const state = playRace(g2, 0);
    expect(finishRace(g, 0, state)).toBe(g);
  });
  test('startSeason desconta salários e treino e fecha a pré-época', () => {
    const g = startGame(1);
    const pay = payroll(g.riders.filter((r) => r.teamId === 'T0'));
    expect(availableBudget(g)).toBeCloseTo(24 - pay, 2);
    const g2 = startSeason(g, 'intensivo');
    expect(g2.finance.preseason).toBe(false);
    expect(g2.finance.level).toBe('intensivo');
    expect(g2.finance.reserve).toBeCloseTo(24 - pay - TRAINING_LEVELS.intensivo.cost, 2);
    expect(startSeason(g2, 'basico')).toBe(g2);
  });
  test('nível inexistente ou inacessível é rejeitado e a reserva nunca é negativa', () => {
    const g = startGame(1);
    expect(startSeason(g, 'turbo')).toBe(g);
    const pobre = JSON.parse(JSON.stringify(g));
    pobre.finance.budget = 1;
    expect(startSeason(pobre, 'normal')).toBe(pobre);
    const b = startSeason(pobre, 'basico');
    expect(b.finance.reserve).toBe(0);
    expect(b.finance.deficitCovered).toBe(true);
  });
  test('finishRace soma prémios, vitórias e pódios do jogador', () => {
    const g = begin(2);
    const state = playRace(g, 0);
    const g2 = finishRace(g, 0, state);
    const mine = g2.calendar[0].result.positions.filter((p) => p.teamId === 'T0');
    const premio = mine.reduce((s, p) => s + prizeFor(p.position), 0);
    expect(g2.calendar[0].result.prize).toBeCloseTo(premio, 2);
    expect(g2.finance.reserve).toBeCloseTo(g.finance.reserve + premio, 2);
    expect(g2.finance.seasonPrize).toBeCloseTo(premio, 2);
    expect(g2.finance.wins).toBe(mine.some((p) => p.position === 1) ? 1 : 0);
    expect(g2.finance.podiums).toBe(mine.filter((p) => p.position <= 3).length > 0 ? 1 : 0);
  });
  test('o treino intensivo recupera mais fadiga que o básico (só na equipa do jogador)', () => {
    const f = (level) => {
      const g = startSeason(startGame(3), level);
      g.riders.forEach((r) => { r.fadiga = 40; });
      const g2 = finishRace(g, 0, playRace(g, 0));
      const m = (t) => g2.riders.filter((r) => t === (r.teamId === 'T0')).reduce((s, r) => s + r.fadiga, 0);
      return { mine: m(true), others: m(false) };
    };
    const a = f('basico');
    const b = f('intensivo');
    expect(b.mine).toBeLessThan(a.mine);
    expect(b.others).toBe(a.others);
  });
  test('newSeason: 2, 1 ou 0 objetivos cumpridos mexem no orçamento e na reputação', () => {
    const base = fakeResult(begin(1), 0, [1, 2, 3]);
    const cenario = (wins) => {
      const g = JSON.parse(JSON.stringify(base));
      g.finance.wins = wins;
      return newSeason(g);
    };
    const dois = cenario(5);
    expect(dois.finance.lastSeason.count).toBe(2);
    expect(dois.finance.reputation).toBe(80);
    expect(dois.finance.budget).toBeCloseTo(27.6, 2);
    const um = cenario(0);
    expect(um.finance.lastSeason.count).toBe(1);
    expect(um.finance.reputation).toBe(65);
    expect(um.finance.budget).toBe(24);
    const g0 = JSON.parse(JSON.stringify(begin(1)));
    const zero = newSeason(g0);
    expect(zero.finance.lastSeason.count).toBe(0);
    expect(zero.finance.reputation).toBe(50);
    expect(zero.finance.budget).toBeCloseTo(20.4, 2);
    expect(zero.finance.preseason).toBe(true);
    expect(zero.finance.dismissed).toBe(false);
  });
  test('reputação 50 e nenhum objetivo: despedido com 3 propostas; aceitar muda de equipa', () => {
    const g = JSON.parse(JSON.stringify(begin(1)));
    g.finance.reputation = 50;
    const d = newSeason(g);
    expect(d.finance.reputation).toBe(30);
    expect(d.finance.dismissed).toBe(true);
    expect(d.finance.offers).toHaveLength(3);
    const alvo = d.finance.offers[0];
    expect(acceptOffer(d, 'T0')).toBe(d);
    const novo = acceptOffer(d, alvo.teamId);
    expect(novo.playerTeamId).toBe(alvo.teamId);
    expect(novo.finance).toMatchObject({ reputation: 50, dismissed: false, offers: [], preseason: true, reserve: 0 });
    expect(novo.finance.budget).toBeCloseTo(alvo.budget, 2);
    expect(acceptOffer(novo, d.finance.offers[1].teamId)).toBe(novo);
    expect(playerSuggestion(novo, 0).riderIds.every((id) => novo.riders.find((r) => r.id === id).teamId === alvo.teamId)).toBe(true);
    const ok = startSeason(renewAll(novo), 'basico');
    expect(ok.finance.preseason).toBe(false);
    expect(raceField(ok, 0).riders.filter((r) => r.teamId === alvo.teamId)).toHaveLength(7);
  });
});

describe('calendário anual (datas)', () => {
  test('o jogo começa a 1 de janeiro de 2026 e cada prova tem a sua data', () => {
    const g = startGame(1);
    expect(g.date).toBe('2026-01-01');
    for (const c of g.calendar) expect(c.date).toBe(RACE_DATES[c.courseId]);
  });

  test('a nova época passa para 2027 e as provas mudam de ano', () => {
    let g = begin(1);
    for (let i = 0; i < g.calendar.length; i++) g = finishRace(g, i, playRace(g, i));
    g = newSeason(g);
    expect(g.date).toBe('2027-01-01');
    for (const c of g.calendar) expect(c.date.startsWith('2027-')).toBe(true);
  });

  test('depois do despedimento a pré-época do ano seguinte mantém propostas e data', () => {
    let g = begin(1);
    g = { ...g, finance: { ...g.finance, reputation: 5 } };
    for (let i = 0; i < g.calendar.length; i++) g = finishRace(g, i, playRace(g, i));
    g = newSeason(g);
    expect(g.date).toBe('2027-01-01');
    if (g.finance.dismissed) expect(g.finance.offers.length).toBeGreaterThan(0);
  });
});

test('depois de uma prova a data avança e a moral/forma dos que correram mudam', () => {
  const g = begin(1);
  const g2 = finishRace(g, 0, playRace(g, 0));
  expect(g2.date).toBe(g.calendar[0].date);
  const mudaram = g2.riders.filter((r) => r.moral !== 50 || r.forma !== 70);
  expect(mudaram.length).toBeGreaterThan(100);
  for (const r of g2.riders) {
    expect(r.forma).toBeGreaterThanOrEqual(30);
    expect(r.forma).toBeLessThanOrEqual(100);
    expect(r.moral).toBeGreaterThanOrEqual(0);
    expect(r.moral).toBeLessThanOrEqual(100);
  }
});

test('semana colada (25 mar–5 abr, 5 provas em 12 dias): há sempre uma sugestão com 7 elegíveis ou o aviso, sem lançar', () => {
  let g = begin(2);
  const ini = g.calendar.findIndex((c) => c.courseId === 'tour-of-bruges');
  for (let i = 0; i < ini; i++) g = finishRace(g, i, playRace(g, i));
  for (let i = ini; i < ini + 5; i++) {
    const sug = playerSuggestion(g, i);
    expect(sug.riderIds).toHaveLength(7);
    expect(sug.riderIds.every((id) => g.riders.find((r) => r.id === id).lesao === 0)).toBe(true);
    g = finishRace(g, i, playRace(g, i));
  }
  expect(g.calendar[ini + 4].courseId).toBe('ronde-van-vlaanderen');
  expect(g.date).toBe('2026-04-05');
}, 120000);
