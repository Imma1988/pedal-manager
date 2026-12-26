import { startGame, startSeason, currentRace, raceField, finishRace, finishStage, standings, isSeasonOver, stageIndexOf } from '../src/game';
import { simulateStage, simulateTour } from '../src/ui/session';
import { createSession, simulateRace } from '../src/ui/session';
import { raceSeed, courseOf } from '../src/game';
import { generalClassification } from '../src/stageRaces';
import { playEntry } from './helpers/playRace';

const TOUR = (g) => g.calendar.findIndex((c) => c.stages);
const base = () => startSeason(startGame(1), 'normal');
const stateOf = (g, i, si) => simulateRace(createSession({ seed: raceSeed(g, i, si), course: courseOf(g, i, si), field: raceField(g, i, undefined, si), playerTeamId: g.playerTeamId }));

describe('volta: campo e convocatória fixa', () => {
  test('etapa 1: 10 equipas × 7; depois de fechada, as etapas seguintes repetem os mesmos ciclistas', () => {
    const g = base();
    const i = TOUR(g);
    const f0 = raceField(g, i, undefined, 0);
    expect(f0.teams).toHaveLength(10);
    for (const t of f0.teams) expect(t.riderIds).toHaveLength(7);
    const g1 = finishStage(g, i, stateOf(g, i, 0));
    expect(stageIndexOf(g1.calendar[i])).toBe(1);
    const f1 = raceField(g1, i, undefined, 1);
    for (const t of f1.teams) expect([...t.riderIds].sort()).toEqual([...f0.teams.find((x) => x.id === t.id).riderIds].sort());
  });
  test('quem abandonou sai do campo e, se era líder, o papel passa a outro', () => {
    const g = finishStage(base(), TOUR(base()), stateOf(base(), TOUR(base()), 0));
    const i = TOUR(g);
    const t = g.teams[3];
    const leader = g.calendar[i].lineups[t.id].leaderId;
    const g2 = JSON.parse(JSON.stringify(g));
    g2.calendar[i].out.push(leader);
    const team = raceField(g2, i, undefined, 1).teams.find((x) => x.id === t.id);
    expect(team.riderIds).toHaveLength(6);
    expect(team.riderIds).not.toContain(leader);
    expect(raceField(g2, i, undefined, 1).riders.filter((r) => r.teamId === t.id && r.role === 'lider')).toHaveLength(1);
  });
});

describe('volta: fechar etapas e a volta', () => {
  test('fechar a etapa 1 deixa a volta aberta, com fadiga e prémio de etapa', () => {
    const g = base();
    const i = TOUR(g);
    const g1 = finishStage(g, i, stateOf(g, i, 0));
    expect(g1.calendar[i].done).toBe(false);
    expect(g1.calendar[i].stages[0].done).toBe(true);
    expect(g1.date).toBe('2026-03-08');
    const ids = new Set(raceField(g, i, undefined, 0).riders.map((r) => r.id));
    expect(g1.riders.filter((r) => ids.has(r.id)).some((r) => r.fadiga > 0)).toBe(true);
    expect(finishStage(g1, i, stateOf(g1, i, 1)).calendar[i].stages[1].done).toBe(true);
  });
  test('a volta inteira: geral por tempo, tempos iguais no contrarrelógio, pontos de etapa e época só acaba com a volta feita', () => {
    const g = base();
    const i = TOUR(g);
    const end = simulateTour(g, i);
    const e = end.calendar[i];
    expect(e.done).toBe(true);
    const gc = e.result.positions;
    expect(gc[0].position).toBe(1);
    for (let k = 1; k < gc.length; k++) expect(gc[k].timeSec).toBeGreaterThanOrEqual(gc[k - 1].timeSec);
    expect(gc).toEqual(generalClassification(e.stages.map((s) => s.result.positions), e.out));
    // CRE (etapa 3): todos os ciclistas de uma equipa têm o mesmo tempo
    const byTeam = {};
    for (const p of e.stages[2].result.positions) (byTeam[p.teamId] ??= new Set()).add(p.timeSec);
    for (const set of Object.values(byTeam)) expect(set.size).toBe(1);
    // classificações incluem os pontos de etapa
    const pts = standings(end).teams.reduce((s, t) => s + t.points, 0);
    expect(pts).toBeGreaterThanOrEqual(25 + 20 + 16 + 13 + 11 + 9 + 7 + 5 + 3 + 1 + 8 * 16);
    expect(e.result.prize).toBeGreaterThan(0);
  });
  test('é determinística e ninguém lesionado volta a correr na volta', () => {
    const g = base();
    const i = TOUR(g);
    const a = simulateTour(g, i);
    const b = simulateTour(g, i);
    expect(a.calendar[i].result.positions).toEqual(b.calendar[i].result.positions);
    const e = a.calendar[i];
    for (let j = 0; j < 8; j++) {
      for (const id of e.stages[j].result.injuries) {
        for (let k = j + 1; k < 8; k++) expect(e.stages[k].result.positions.some((p) => p.riderId === id)).toBe(false);
        expect(e.result.positions.some((p) => p.riderId === id)).toBe(false);
      }
    }
    const lesionados = e.stages.reduce((n, st) => n + st.result.injuries.length, 0);
    expect(e.out).toHaveLength(lesionados);
  });
  test('isSeasonOver exige a volta feita; finishRace não mexe numa volta', () => {
    let g = base();
    for (let i = 0; i < g.calendar.length; i++) if (!g.calendar[i].stages) g = playEntry(g, i);
    expect(isSeasonOver(g)).toBe(false);
    expect(currentRace(g).stage).toMatchObject({ index: 0, count: 8 });
    expect(finishRace(g, TOUR(g), stateOf(g, TOUR(g), 0))).toBe(g);
    g = simulateStage(g, TOUR(g));
    expect(currentRace(g).stage.index).toBe(1);
    g = simulateTour(g, TOUR(g));
    expect(isSeasonOver(g)).toBe(true);
  }, 120000);
});
