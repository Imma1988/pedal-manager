import { startGame } from '../src/game';
import { ageOf } from '../src/progression';
import { contractYears, marketPrice, freePrice, saleValue, topAttr, isExpired, activeSquad, teamLeaderId, squadProblems, buyRider, sellRider, renewRider, renewAll } from '../src/market';

const rich = (g, reserve = 100) => ({ ...g, finance: { ...g.finance, reserve } });
const base = () => rich(startGame(5));
const squad = (g, t) => g.riders.filter((r) => r.teamId === t);
const sellable = (g) => squad(g, 'T0').filter((r) => r.type === 'clas' || r.type === 'trep').pop();
const bestOther = (g, t) => {
  const leader = teamLeaderId(squad(g, t));
  return squad(g, t).filter((r) => r.id !== leader).sort((a, b) => topAttr(b) - topAttr(a))[0];
};

describe('preços e contratos', () => {
  const g = startGame(5);
  const r = g.riders[30];
  const withAge = (age, potencialExtra = 0) => ({
    ...r,
    born: 2026 + (g.season - 1) - age,
    potencial: Object.fromEntries(Object.entries(r.attrs).map(([k, v]) => [k, Math.min(99, v + potencialExtra)])),
  });
  test('marketPrice sobe para jovens com margem e desce para veteranos', () => {
    expect(marketPrice(withAge(21), 1)).toBeGreaterThan(marketPrice(withAge(34), 1));
    const sem = marketPrice({ ...withAge(26), attrs: r.attrs, potencial: r.attrs }, 1);
    const com = marketPrice({ ...withAge(26), attrs: r.attrs, potencial: Object.fromEntries(Object.keys(r.attrs).map((k) => [k, r.attrs[k] + 15])) }, 1);
    expect(com / sem).toBeGreaterThan(1.35);
    expect(com / sem).toBeLessThan(1.45);
    expect(ageOf(1, withAge(21).born)).toBe(21);
  });
  test('saleValue < freePrice < marketPrice', () => {
    expect(saleValue(r, 1)).toBeLessThan(freePrice(r, 1));
    expect(freePrice(r, 1)).toBeLessThan(marketPrice(r, 1));
  });
  test('isExpired só quando contractEnd < época', () => {
    expect(isExpired({ contractEnd: 2 }, 2)).toBe(false);
    expect(isExpired({ contractEnd: 1 }, 2)).toBe(true);
    expect(isExpired({}, 9)).toBe(false);
  });
  test('contractYears é determinístico e entre 1 e 3', () => {
    for (const id of ['T0-R1', 'T3-R9', 'x']) {
      expect(contractYears(5, id)).toBe(contractYears(5, id));
      expect([1, 2, 3]).toContain(contractYears(5, id));
    }
  });
  test('teamLeaderId devolve o de maior topAttr', () => {
    const s = squad(g, 'T0');
    const id = teamLeaderId(s);
    expect(topAttr(s.find((x) => x.id === id))).toBe(Math.max(...s.map(topAttr)));
  });
  test('squadProblems aceita o plantel inicial e rejeita tamanho e composição', () => {
    const s = squad(g, 'T0');
    expect(squadProblems(s)).toEqual([]);
    expect(squadProblems(s.slice(0, 15)).length).toBeGreaterThan(0);
    expect(squadProblems(s.map((x) => ({ ...x, type: 'trep' }))).length).toBeGreaterThan(0);
  });
});

describe('operações do jogador', () => {
  test('buyRider a uma rival', () => {
    const g = base();
    const t = g.teams.find((x) => x.id === 'T3');
    const target = bestOther(g, 'T3');
    const price = marketPrice(target, g.season);
    const n = buyRider(g, target.id, 2);
    const bought = n.riders.find((r) => r.id === target.id);
    expect(bought.teamId).toBe('T0');
    expect(bought.contractEnd).toBe(g.season + 1);
    expect(n.teams.find((x) => x.id === 'T0').riderIds).toContain(target.id);
    expect(n.teams.find((x) => x.id === 'T3').riderIds).not.toContain(target.id);
    expect(n.finance.reserve).toBeCloseTo(100 - price, 2);
    expect(n.teams.find((x) => x.id === 'T3').reserve).toBeCloseTo((t.reserve ?? 0) + price, 2);
    expect(g.riders.find((r) => r.id === target.id).teamId).toBe('T3'); // não muta
  });
  test('buyRider a um livre custa freePrice', () => {
    const g = base();
    const sold = sellRider(g, sellable(g).id);
    const free = sold.riders.find((r) => r.teamId === 'FREE');
    const n = buyRider(sold, free.id, 1);
    expect(n.finance.reserve).toBeCloseTo(sold.finance.reserve - freePrice(free, g.season), 2);
    expect(n.riders.find((r) => r.id === free.id).teamId).toBe('T0');
  });
  test('buyRider ignorado em casos inválidos', () => {
    const g = base();
    const target = bestOther(g, 'T3');
    const poor = rich(g, 0.01);
    expect(buyRider(poor, target.id)).toBe(poor);
    const leader = g.riders.find((r) => r.id === teamLeaderId(squad(g, 'T3')));
    expect(buyRider(g, leader.id)).toBe(g);
    expect(buyRider(g, squad(g, 'T0')[0].id)).toBe(g);
    const notPre = { ...g, finance: { ...g.finance, preseason: false } };
    expect(buyRider(notPre, target.id)).toBe(notPre);
    expect(buyRider(g, 'inexistente')).toBe(g);
    let full = g;
    for (let i = 0; i < 4; i++) full = buyRider(full, squad(full, 'T' + (i + 1)).filter((r) => r.id !== teamLeaderId(squad(full, 'T' + (i + 1))))[0].id);
    expect(squad(full, 'T0').length).toBe(24);
    const t5 = bestOther(full, 'T5');
    expect(buyRider(full, t5.id)).toBe(full);
  });
  test('sellRider vai para os livres e soma saleValue', () => {
    const g = base();
    const r = sellable(g);
    const n = sellRider(g, r.id);
    const sold = n.riders.find((x) => x.id === r.id);
    expect(sold.teamId).toBe('FREE');
    expect(n.teams.find((t) => t.id === 'T0').riderIds).not.toContain(r.id);
    expect(n.finance.reserve).toBeCloseTo(100 + saleValue(r, g.season), 2);
  });
  test('sellRider ignorado se ficar < 16 ou violar a composição', () => {
    let g = base();
    for (let i = 0; i < 4; i++) g = sellRider(g, squad(g, 'T0').filter((r) => r.type === 'trep' || r.type === 'clas' || r.type === 'sprint')[0].id);
    const at16 = squad(g, 'T0').length;
    const attempt = sellRider(g, squad(g, 'T0')[0].id);
    expect(at16).toBe(16);
    expect(attempt).toBe(g);
  });
  test('renewRider só para expirados do jogador, 1–3 anos', () => {
    const g = { ...base(), season: 2 };
    const g2 = { ...g, riders: g.riders.map((r, i) => (r.teamId === 'T0' ? { ...r, contractEnd: i < 3 ? 1 : 3 } : r)) };
    const id = g2.riders.find((r) => r.teamId === 'T0' && r.contractEnd === 1).id;
    expect(renewRider(g2, id, 3).riders.find((r) => r.id === id).contractEnd).toBe(4);
    expect(renewRider(g2, id, 0)).toBe(g2);
    expect(renewRider(g2, id, 4)).toBe(g2);
    const valido = g2.riders.find((r) => r.teamId === 'T0' && r.contractEnd !== 1).id;
    expect(renewRider(g2, valido, 2)).toBe(g2);
    expect(activeSquad(g2).length).toBe(17);
    expect(activeSquad(renewAll(g2)).length).toBe(20);
  });
  test('vender e recomprar nunca dá lucro', () => {
    const g = base();
    const r = sellable(g);
    const n = buyRider(sellRider(g, r.id), r.id, 1);
    expect(n.finance.reserve).toBeLessThan(100);
  });
});
