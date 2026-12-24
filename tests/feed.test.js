import { buildFeed, levelOf, buildRoster, buildGroupInfo, buildFavorites } from '../src/ui/feed';
import { createSession, tick, resume } from '../src/ui/session';
import { isFinished } from '../src/engine';

const riders = [
  { id: 'A', teamId: 'T0', role: 'gregario', name: 'Ana' },
  { id: 'B', teamId: 'T1', role: 'lider', name: 'Bruno' },
  { id: 'C', teamId: 'T1', role: 'gregario', name: 'Carlos' },
  { id: 'D', teamId: 'T2', role: 'gregario', name: 'Duarte' },
  { id: 'E', teamId: 'T2', role: 'gregario', name: 'Eva' },
];
const ev = (riderId, kind, km, extra = {}) => ({ riderId, kind, km, text: `Km ${km}: ${riderId} ${kind}`, cause: 'x', ...extra });

test('níveis: líder meu 3, ordens e quedas da minha equipa 3, rivais só em ataque/fuga/queda', () => {
  const by = new Map([...riders, { id: 'L', teamId: 'T0', role: 'lider', name: 'Leo' }].map((r) => [r.id, r]));
  const lv = (id, kind, km = 5, opts) => levelOf(ev(id, kind, km), by, 'T0', opts);
  expect(lv('L', 'descolou')).toBe(3); // o meu líder: tudo
  expect(lv('A', 'fuga')).toBe(3); // ordem/queda de um gregário meu
  expect(lv('A', 'queda')).toBe(3);
  expect(lv('A', 'descolou')).toBe(2); // gregário meu a descolar: relevante, mas não urgente
  expect(lv('B', 'ataque')).toBe(2); // líder rival a atacar
  expect(lv('B', 'apanhado')).toBe(1); // líder rival a juntar-se: ruído...
  expect(lv('B', 'apanhado', 170, { decisiveFromKm: 160 })).toBe(2); // ...até à fase decisiva
  expect(lv('C', 'queda')).toBe(1);
  expect(lv('A', 'chegada', 200)).toBe(0);
});

test('descolou e apanhado do mesmo gregário em poucos km é ruído (nível 1)', () => {
  const log = [ev('A', 'descolou', 10), ev('A', 'apanhado', 12), ev('A', 'descolou', 50)];
  const f = buildFeed(log, riders, 'T0', 'importante');
  expect(f.map((i) => `${i.kind}@${i.km}`)).toEqual(['descolou@50']);
});

test('modo importante só mostra a minha equipa e os líderes rivais', () => {
  const log = [ev('C', 'queda', 3), ev('A', 'fuga', 4), ev('B', 'ataque', 5), ev('D', 'fuga', 6)];
  const f = buildFeed(log, riders, 'T0', 'importante');
  expect(f.map((i) => i.riderId)).toEqual(['B', 'A']); // do mais recente para o mais antigo
});

test('modo tudo junta eventos iguais do mesmo km de ciclistas sem importância', () => {
  const log = [ev('D', 'fuga', 0), ev('E', 'fuga', 0), ev('C', 'fuga', 0), ev('A', 'fuga', 0)];
  const f = buildFeed(log, riders, 'T0', 'tudo');
  expect(f).toHaveLength(2);
  const grupo = f.find((i) => i.count > 1);
  expect(grupo.count).toBe(3);
  expect(grupo.text).toMatch(/^3 ciclistas/);
  expect(f.find((i) => i.riderId === 'A').count).toBe(1); // o meu nunca se junta
});

test('a chegada nunca entra no relato e há um limite de itens', () => {
  const log = [ev('A', 'chegada', 200)];
  expect(buildFeed(log, riders, 'T0', 'tudo')).toHaveLength(0);
  const muitos = Array.from({ length: 100 }, (_, i) => ev('A', 'descolou', i));
  expect(buildFeed(muitos, riders, 'T0', 'tudo', 30)).toHaveLength(30);
});

test('numa corrida real o modo importante tem bem menos itens do que tudo', () => {
  const s = createSession({ seed: 1 });
  let guard = 0;
  while (!isFinished(s.state)) {
    tick(s);
    if (s.paused) resume(s);
    if (++guard > 1000) throw new Error('não termina');
  }
  const imp = buildFeed(s.state.log, s.state.riders, 'T0', 'importante', 1000);
  const tudo = buildFeed(s.state.log, s.state.riders, 'T0', 'tudo', 1000);
  expect(imp.length).toBeGreaterThan(0);
  expect(imp.length).toBeLessThan(tudo.length / 2);
  expect(imp.length / s.state.course.totalKm).toBeLessThan(0.6); // menos de um evento a cada 2 km
});

test('itens do relato identificam a equipa: mine, nome do ciclista e nome da equipa', () => {
  const teamNames = { T0: 'Aurora', T1: 'Borealis' };
  const log = [ev('A', 'fuga', 4, { text: 'Km 4: Ana parte em fuga no plano' }), ev('B', 'ataque', 5, { text: 'Km 5: Bruno ataca no plano' })];
  const [rival, meu] = buildFeed(log, riders, 'T0', 'importante', 40, Infinity, teamNames);
  expect(meu).toMatchObject({ mine: true, name: 'Ana', teamName: 'Aurora', rest: 'parte em fuga no plano' });
  expect(rival).toMatchObject({ mine: false, name: 'Bruno', teamName: 'Borealis', rest: 'ataca no plano' });
});

test('itens agrupados não têm nome de ciclista nem são meus', () => {
  const log = [ev('D', 'fuga', 0), ev('E', 'fuga', 0)];
  const [g] = buildFeed(log, riders, 'T0', 'tudo');
  expect(g).toMatchObject({ mine: false, name: null });
  expect(g.text).toMatch(/^2 ciclistas/);
});

test('buildRoster lista a minha equipa com função, energia, grupo e diferença', () => {
  const state = {
    riders: [
      { id: 'A', teamId: 'T0', role: 'lider', name: 'Ana', energy: 80, order: 'seguir', timeSec: 10 },
      { id: 'B', teamId: 'T1', role: 'lider', name: 'Bruno', energy: 90, order: 'seguir', timeSec: 0 },
      { id: 'G', teamId: 'T0', role: 'gregario', name: 'Gil', energy: 55, order: 'fuga', timeSec: 0 },
      { id: 'S', teamId: 'T0', role: 'sprinter', name: 'Sara', energy: 70, order: 'seguir', timeSec: 10 },
    ],
  };
  const gs = [
    { riderIds: ['B', 'G'], gapSec: 0 },
    { riderIds: ['A', 'S'], gapSec: 10 },
  ];
  const roster = buildRoster(state, gs, 'T0');
  expect(roster.map((r) => r.id)).toEqual(['A', 'S', 'G']); // líder, sprinter, gregários
  expect(roster[0]).toMatchObject({ name: 'Ana', role: 'lider', energy: 80, groupIndex: 1, gapSec: 10, order: 'seguir' });
  expect(roster[2]).toMatchObject({ groupIndex: 0, gapSec: 0, order: 'fuga' });
});

test('o momento-chave aparece no relato em todos os modos e no topo, com o motivo', () => {
  const log = [ev('B', 'descolou', 10), { riderId: null, kind: 'momento', km: 170, text: 'Km 170: Faltam 30 km para a meta', cause: 'A corrida parou: dá as tuas ordens' }];
  for (const mode of ['importante', 'tudo']) {
    const f = buildFeed(log, riders, 'T0', mode);
    expect(f[0]).toMatchObject({ kind: 'momento', km: 170, rest: 'Faltam 30 km para a meta', cause: 'A corrida parou: dá as tuas ordens', mine: false, name: null });
  }
});

test('buildGroupInfo: favorito de cada grupo, lista ordenada e a minha equipa marcada', () => {
  const rs = [
    { id: 'L0', teamId: 'T0', role: 'lider', name: 'Leo Mota', attrs: { montanha: 70, classicas: 70 } },
    { id: 'G0', teamId: 'T0', role: 'gregario', name: 'Gil Reis', attrs: { montanha: 50, classicas: 50 } },
    { id: 'L1', teamId: 'T1', role: 'lider', name: 'Bruno Alves', attrs: { montanha: 90, classicas: 80 } },
    { id: 'S1', teamId: 'T1', role: 'sprinter', name: 'Sara Lima', attrs: { montanha: 40, classicas: 60 } },
    { id: 'G1', teamId: 'T1', role: 'gregario', name: 'Gui Pinto', attrs: { montanha: 55, classicas: 55 } },
    { id: 'G2', teamId: 'T2', role: 'gregario', name: 'Eva Cruz', attrs: { montanha: 60, classicas: 50 } },
  ];
  const gs = [
    { riderIds: ['L1', 'S1', 'G1', 'L0'], gapSec: 0 },
    { riderIds: ['G0', 'G2'], gapSec: 95 },
  ];
  const info = buildGroupInfo({ riders: rs }, gs, 'T0', { T0: 'Minha', T1: 'Rival' });
  expect(info).toHaveLength(2);
  expect(info[0]).toMatchObject({ index: 0, size: 4, gapSec: 0, star: { id: 'L1', name: 'Bruno Alves', mine: false } });
  expect(info[0].riders.map((r) => r.id)).toEqual(['L1', 'L0', 'S1', 'G1']); // líderes (melhor primeiro), sprinter, gregários
  expect(info[0].riders.find((r) => r.id === 'L0')).toMatchObject({ mine: true, teamName: 'Minha' });
  expect(info[1].star).toMatchObject({ id: 'G2', mine: false }); // sem líder nem sprinter: o melhor classificado
  expect(info[1].riders.map((r) => r.id)).toEqual(['G2', 'G0']);
});

test('buildFavorites ordena os líderes por força, marca o top 3 e não mostra a energia', () => {
  const rs = [
    { id: 'L0', teamId: 'T0', role: 'lider', name: 'Leo Mota', energy: 91, attrs: { montanha: 70, classicas: 70 } },
    { id: 'L1', teamId: 'T1', role: 'lider', name: 'Bruno Alves', energy: 12, attrs: { montanha: 90, classicas: 80 } },
    { id: 'L2', teamId: 'T2', role: 'lider', name: 'Rui Pires', energy: 55, attrs: { montanha: 60, classicas: 60 } },
    { id: 'L3', teamId: 'T3', role: 'lider', name: 'Tomé Sá', energy: 70, attrs: { montanha: 80, classicas: 75 } },
    { id: 'L4', teamId: 'T4', role: 'lider', name: 'Zé Lobo', energy: 70, attrs: { montanha: 50, classicas: 50 } },
    { id: 'G1', teamId: 'T1', role: 'gregario', name: 'Gui Pinto', energy: 70, attrs: { montanha: 99, classicas: 99 } },
  ];
  const gs = [{ riderIds: ['L1', 'L3', 'G1'], gapSec: 0 }, { riderIds: ['L0', 'L2'], gapSec: 95 }, { riderIds: ['L4'], gapSec: 300 }];
  const fav = buildFavorites({ riders: rs }, gs, 'T0', { T0: 'Minha', T1: 'Rival' });
  expect(fav.map((f) => f.id)).toEqual(['L1', 'L3', 'L0', 'L2', 'L4']); // só líderes, do mais forte para o mais fraco
  expect(fav.map((f) => f.rank)).toEqual([1, 2, 3, 4, 5]);
  expect(fav.map((f) => f.top)).toEqual([true, true, true, false, false]);
  expect(fav[0]).toMatchObject({ name: 'Bruno Alves', teamName: 'Rival', mine: false, groupIndex: 0, gapSec: 0 });
  expect(fav[2]).toMatchObject({ mine: true, groupIndex: 1, gapSec: 95 });
  expect(fav.every((f) => !('energy' in f))).toBe(true);
});
