import { buildRiders } from '../src/data/teams2026';
import { startGame } from '../src/game';
import { ATTRS, mainAttr } from '../src/data/attributes';
import { ageOf, initProgress, roomOf, potentialLabel, focusAttr, trainRider, ageRider, retireAndReplace, makeRookie } from '../src/progression';

const base = buildRiders();
const all = (seed) => base.map((r) => initProgress(r, seed));
const young = () => initProgress({ ...base.find((r) => r.type === 'trep' && r.born >= 2003), attrs: { ...base[0].attrs } }, 1);
const withRoom = (r, room) => ({ ...r, potencial: Object.fromEntries(ATTRS.map((a) => [a, Math.min(99, r.attrs[a] + room)])) });

test('ageOf usa 2026 como época 1', () => {
  expect(ageOf(1, 2000)).toBe(26);
  expect(ageOf(3, 2000)).toBe(28);
});

describe('initProgress', () => {
  test('é determinístico por semente e varia entre sementes', () => {
    expect(all(7)).toEqual(all(7));
    const a = all(1);
    const b = all(2);
    expect(a.some((r, i) => r.reforma !== b[i].reforma || JSON.stringify(r.potencial) !== JSON.stringify(b[i].potencial))).toBe(true);
  });
  test('reforma entre 35 e 40 e variada', () => {
    const rs = all(1).map((r) => r.reforma);
    for (const x of rs) { expect(x).toBeGreaterThanOrEqual(35); expect(x).toBeLessThanOrEqual(40); }
    expect(new Set(rs).size).toBeGreaterThanOrEqual(4);
  });
  test('campos novos e potencial dentro dos limites', () => {
    for (const r of all(1)) {
      expect(r).toMatchObject({ foco: 'auto', lesao: 0 });
      expect(r.frac).toEqual({});
      for (const a of ATTRS) {
        expect(r.potencial[a]).toBeGreaterThanOrEqual(r.attrs[a]);
        expect(r.potencial[a]).toBeLessThanOrEqual(99);
      }
    }
  });
  test('jovens têm mais margem que veteranos', () => {
    const rs = all(1);
    const media = (xs) => xs.reduce((s, r) => s + roomOf(r), 0) / xs.length;
    const jovens = rs.filter((r) => ageOf(1, r.born) <= 21);
    const velhos = rs.filter((r) => ageOf(1, r.born) >= 30);
    expect(media(jovens)).toBeGreaterThan(media(velhos));
    for (const r of velhos) expect(roomOf(r)).toBe(0);
  });
  test('potentialLabel por margem', () => {
    const r = initProgress(base[0], 1);
    expect(potentialLabel(withRoom(r, 10))).toBe('alto');
    expect(potentialLabel(withRoom(r, 5))).toBe('médio');
    expect(potentialLabel(withRoom(r, 1))).toBe('baixo');
  });
});

describe('trainRider', () => {
  const jovem = () => {
    const r = initProgress(base.find((x) => x.type === 'trep'), 1);
    return withRoom({ ...r, attrs: { ...r.attrs, montanha: 70 }, born: 2006, foco: 'montanha', frac: {}, lesao: 0 }, 10);
  };
  const treina = (r, n, raced, season = 1) => { let x = r; for (let i = 0; i < n; i++) x = trainRider(x, season, raced); return x; };
  const total = (r, a) => r.attrs[a] + (r.frac[a] ?? 0);

  test('um jovem sobe pelo menos 1 ponto em 8 provas sem correr', () => {
    const j = jovem();
    expect(treina(j, 8, false).attrs.montanha).toBeGreaterThanOrEqual(j.attrs.montanha + 1);
  });
  test('correr dá menos ganho do que descansar', () => {
    const j = jovem();
    expect(total(treina(j, 8, true), 'montanha')).toBeLessThan(total(treina(j, 8, false), 'montanha'));
  });
  test('um veterano sobe menos do que um jovem com a mesma margem', () => {
    const j = jovem();
    const v = { ...j, born: 1991 };
    expect(total(treina(v, 8, false), 'montanha')).toBeLessThan(total(treina(j, 8, false), 'montanha'));
  });
  test('no teto não muda nem produz NaN', () => {
    const j = withRoom(jovem(), 0);
    const r = treina(j, 8, false);
    expect(r.attrs).toEqual(j.attrs);
    expect(Object.values(r.frac).every((x) => Number.isFinite(x))).toBe(true);
  });
  test('nunca passa do potencial nem de 99', () => {
    const r = treina(withRoom(jovem(), 2), 40, false);
    expect(r.attrs.montanha).toBeLessThanOrEqual(r.potencial.montanha);
    expect(r.attrs.montanha).toBeLessThanOrEqual(99);
  });
  test('o multiplicador de taxa acelera ou trava o treino', () => {
    const j = jovem();
    let lento = j; let rapido = j;
    for (let i = 0; i < 8; i++) { lento = trainRider(lento, 1, false, 0.7); rapido = trainRider(rapido, 1, false, 1.4); }
    expect(total(rapido, 'montanha')).toBeGreaterThan(total(lento, 'montanha'));
  });
  test('lesionado não treina', () => {
    const j = { ...jovem(), lesao: 2 };
    expect(treina(j, 8, false).attrs).toEqual(j.attrs);
  });
  test('foco automático treina o atributo principal da especialidade', () => {
    const j = { ...jovem(), foco: 'auto', type: 'sprint' };
    expect(focusAttr(j)).toBe(mainAttr('sprint'));
    expect(focusAttr({ ...j, foco: 'descida' })).toBe('descida');
  });
  test('não muta o original', () => {
    const j = jovem();
    const copia = JSON.stringify(j);
    trainRider(j, 1, false);
    expect(JSON.stringify(j)).toBe(copia);
  });
});

describe('ageRider', () => {
  const com = (born) => ({ ...initProgress(base[0], 1), born, attrs: { ...base[0].attrs, montanha: 80, sprint: 80, resistencia: 80, classicas: 80 } });
  test('aos 26 não altera', () => expect(ageRider(com(2000), 1, 1).attrs).toEqual(com(2000).attrs));
  test('aos 34 baixa a resistência e não toca nas clássicas', () => {
    const r = ageRider(com(1992), 1, 1);
    expect(r.attrs.resistencia).toBeLessThan(80);
    expect(r.attrs.classicas).toBe(80);
  });
  test('é determinístico e respeita o mínimo de 30', () => {
    expect(ageRider(com(1985), 2, 5)).toEqual(ageRider(com(1985), 2, 5));
    const fraco = { ...com(1985), attrs: { ...com(1985).attrs, montanha: 30, sprint: 30, resistencia: 30 } };
    expect(ageRider(fraco, 1, 1).attrs.montanha).toBe(30);
  });
  test('30–33 anos declinam em média menos do que ≥ 34', () => {
    const dec = (born) => { let s = 0; for (let seed = 1; seed <= 200; seed++) { const r = ageRider(com(born), 1, seed); s += 240 - (r.attrs.montanha + r.attrs.sprint + r.attrs.resistencia); } return s / 200; };
    expect(dec(1995)).toBeGreaterThan(0);
    expect(dec(1995)).toBeLessThan(dec(1990));
  });
});

describe('injuriesFromLog', () => {
  const { injuriesFromLog } = require('../src/progression');
  test('sem quedas não há lesões', () => {
    expect(injuriesFromLog([{ kind: 'ataque', riderId: 'a' }], 1)).toEqual([]);
  });
  test('quedas dão lesões de 1 a 3 provas, sem repetir e determinísticas', () => {
    const log = Array.from({ length: 500 }, (_, i) => ({ kind: 'queda', riderId: `r${i % 400}` }));
    const a = injuriesFromLog(log, 3);
    expect(a).toEqual(injuriesFromLog(log, 3));
    expect(a.length).toBeGreaterThan(15);
    expect(a.length).toBeLessThan(55);
    expect(new Set(a.map((x) => x.riderId)).size).toBe(a.length);
    for (const x of a) expect([1, 2, 3]).toContain(x.races);
  });
});

describe('makeRookie', () => {
  const { makeRookie } = require('../src/progression');
  test('jovem de 19–21 anos, escalão baixo, margem 8–12', () => {
    for (let k = 0; k < 10; k++) {
      const r = makeRookie({ id: 'T3' }, 'sprint', 2, k, 1);
      const age = ageOf(2, r.born);
      expect(age).toBeGreaterThanOrEqual(19);
      expect(age).toBeLessThanOrEqual(21);
      expect(r).toMatchObject({ teamId: 'T3', type: 'sprint', id: `T3-N2-${k}`, foco: 'auto', lesao: 0 });
      expect(r.attrs.sprint).toBeLessThanOrEqual(66);
      expect(roomOf(r)).toBeGreaterThanOrEqual(8);
      expect(roomOf(r)).toBeLessThanOrEqual(12);
      expect(r.reforma).toBeGreaterThanOrEqual(35);
      expect(r.name.length).toBeGreaterThan(3);
    }
  });
});

describe('retireAndReplace', () => {
  const { retireAndReplace } = require('../src/progression');
  const mk = () => {
    const riders = base.map((r) => initProgress(r, 1));
    return { season: 12, seed: 1, riders, retired: [], teams: Array.from({ length: 10 }, (_, t) => ({ id: `T${t}`, name: `E${t}`, riderIds: riders.filter((r) => r.teamId === `T${t}`).map((r) => r.id) })) };
  };
  test('quem atinge a idade de reforma sai e é substituído na mesma equipa e especialidade', () => {
    const g = mk();
    const velho = g.riders.find((r) => r.teamId === 'T2' && r.type === 'greg');
    velho.born = 2026 + 11 - 40; // 40 anos na época 12
    velho.reforma = 35;
    const out = retireAndReplace(g);
    expect(out.game.riders.find((r) => r.id === velho.id)).toBeUndefined();
    expect(out.game.retired.map((r) => r.id)).toContain(velho.id);
    expect(out.report.retired.map((r) => r.id)).toContain(velho.id);
    const i = out.report.retired.findIndex((r) => r.id === velho.id);
    const novo = out.game.riders.find((r) => r.id === out.report.rookies[i].id);
    expect(out.report.rookies[i].teamId).toBe('T2');
    expect(novo.type).toBe('greg');
    const t2 = out.game.teams.find((t) => t.id === 'T2');
    expect(t2.riderIds).toHaveLength(20);
    expect(new Set(t2.riderIds).size).toBe(20);
    expect(t2.riderIds).not.toContain(velho.id);
    expect(new Set(out.game.riders.map((r) => r.id)).size).toBe(out.game.riders.length);
    expect(new Set(out.game.riders.map((r) => r.name)).size).toBe(out.game.riders.length);
    expect(g.riders).toContain(velho); // original intacto
  });
});

describe('ciclistas livres e contratos', () => {
  test('ciclista livre na idade de reforma é removido sem rookie nem erro', () => {
    const g0 = startGame(2);
    const free = { ...g0.riders[0], teamId: 'FREE', reforma: 35, born: 2026 - 40 };
    const g = { ...g0, season: 2, riders: [...g0.riders.filter((r) => r.id !== free.id), free], teams: g0.teams.map((t) => ({ ...t, riderIds: t.riderIds.filter((id) => id !== free.id) })) };
    const { game, report } = retireAndReplace(g);
    expect(game.riders.find((r) => r.id === free.id)).toBeUndefined();
    expect(game.retired.map((r) => r.id)).toContain(free.id);
    expect(report.rookies.filter((x) => x.teamId === 'FREE')).toHaveLength(0);
  });
  test('rookies saem com contrato de 3 épocas', () => {
    const r = makeRookie({ id: 'T1' }, 'trep', 4, 0, 7);
    expect(r.contractEnd).toBe(6);
  });
});
