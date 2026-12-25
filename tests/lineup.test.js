import { buildRiders } from '../src/data/teams2026';
import { courseById } from '../src/courses2026';
import { suggestLineup, validLineup, assignRoles, raceScore, raceKind, LINEUP_SIZE } from '../src/lineup';

const all = buildRiders().map((r) => ({ ...r, forma: 70, fadiga: 0, moral: 50 }));
const team = (t) => all.filter((r) => r.teamId === t);
const roubaix = courseById('paris-roubaix');
const liege = courseById('liege-bastogne-liege');
const sanremo = courseById('milano-sanremo');

test('tipos de prova', () => {
  expect(raceKind(roubaix)).toBe('pave');
  expect(raceKind(liege)).toBe('subidas');
  expect(raceKind(sanremo)).toBe('sprint');
});
test('a sugestão tem 7 distintos, líder incluído, e é válida', () => {
  for (const c of [roubaix, liege, sanremo]) {
    const l = suggestLineup(team('T0'), c);
    expect(l.riderIds).toHaveLength(LINEUP_SIZE);
    expect(new Set(l.riderIds).size).toBe(7);
    expect(l.riderIds).toContain(l.leaderId);
    expect(validLineup(team('T0'), l)).toBe(true);
  }
});
test('o líder é o de maior pontuação para a prova', () => {
  const lr = suggestLineup(team('T1'), roubaix).leaderId;
  expect(team('T1').find((r) => r.id === lr).name).toBe('Wout van Aert');
  const ll = suggestLineup(team('T0'), liege).leaderId;
  expect(team('T0').find((r) => r.id === ll).name).toBe('Tadej Pogačar');
});
test('um ciclista muito cansado sai da sugestão quando há alternativa semelhante', () => {
  const t = team('T0').map((r) => ({ ...r }));
  const star = suggestLineup(t, liege).riderIds[6];
  t.find((r) => r.id === star).fadiga = 80;
  expect(suggestLineup(t, liege).riderIds).not.toContain(star);
});
test('validLineup rejeita convocatórias inválidas', () => {
  const t = team('T0');
  const ok = suggestLineup(t, liege);
  expect(validLineup(t, { ...ok, riderIds: ok.riderIds.slice(0, 6) })).toBe(false);
  expect(validLineup(t, { ...ok, riderIds: [...ok.riderIds.slice(0, 6), ok.riderIds[0]] })).toBe(false);
  expect(validLineup(all, { ...ok, riderIds: [...ok.riderIds.slice(0, 6), team('T1')[0].id] })).toBe(false);
  const outsider = t.find((r) => !ok.riderIds.includes(r.id)).id;
  expect(validLineup(t, { ...ok, leaderId: outsider })).toBe(false);
  expect(validLineup(t, null)).toBe(false);
});
test('assignRoles: 1 líder, 1 sprinter (melhor sprint dos outros) e 5 gregários', () => {
  const t = team('T2');
  const l = suggestLineup(t, sanremo);
  const r = assignRoles(t, l);
  expect(r).toHaveLength(7);
  expect(r.filter((x) => x.role === 'lider')).toHaveLength(1);
  expect(r.filter((x) => x.role === 'gregario')).toHaveLength(5);
  const sp = r.find((x) => x.role === 'sprinter');
  const others = r.filter((x) => x.role !== 'lider');
  expect(sp.attrs.sprint).toBe(Math.max(...others.map((x) => x.attrs.sprint)));
});
test('equipa sem sprinter de especialidade ainda tem sprinter e líder', () => {
  const t = team('T0').filter((r) => r.type !== 'sprint');
  const r = assignRoles(t, suggestLineup(t, roubaix));
  expect(r.some((x) => x.role === 'sprinter')).toBe(true);
  expect(r.some((x) => x.role === 'lider')).toBe(true);
});
test('raceScore sobe com a forma e desce com a fadiga', () => {
  const base = team('T0')[0];
  expect(raceScore({ ...base, forma: 90 }, liege)).toBeGreaterThan(raceScore(base, liege));
  expect(raceScore({ ...base, fadiga: 50 }, liege)).toBeLessThan(raceScore(base, liege));
});

describe('lesionados', () => {
  const { isAvailable } = require('../src/lineup');
  test('um lesionado fica fora da sugestão e a convocatória com ele é inválida', () => {
    const t = team('T0').map((r) => ({ ...r }));
    const star = suggestLineup(t, liege).leaderId;
    t.find((r) => r.id === star).lesao = 2;
    expect(isAvailable(t.find((r) => r.id === star))).toBe(false);
    const s = suggestLineup(t, liege);
    expect(s.riderIds).not.toContain(star);
    expect(validLineup(t, { riderIds: [star, ...s.riderIds.slice(0, 6)], leaderId: star })).toBe(false);
  });
  test('com demasiados lesionados completa os 7 com os menos lesionados', () => {
    const t = team('T0').map((r, i) => ({ ...r, lesao: i < 16 ? 1 + (i % 3) : 0 }));
    const s = suggestLineup(t, liege);
    expect(s.riderIds).toHaveLength(7);
    expect(new Set(s.riderIds).size).toBe(7);
    const livres = t.filter((r) => r.lesao === 0).map((r) => r.id);
    for (const id of livres) expect(s.riderIds).toContain(id);
  });
});
