import { startGame } from '../src/game';
import { payroll, salaryOf, wageOf } from '../src/finance';
import { OFFERS, acceptChance, chanceLabel, negotiateBuy, negotiateRenew, buyRider, activeSquad, isExpired, teamLeaderId, topAttr } from '../src/market';

const rich = (g, reserve = 200) => ({ ...g, finance: { ...g.finance, reserve } });
const base = () => rich(startGame(5));
const outro = (g) => {
  const sq = g.riders.filter((r) => r.teamId === 'T3');
  const leader = teamLeaderId(sq);
  return sq.filter((r) => r.id !== leader).sort((a, b) => topAttr(b) - topAttr(a))[0];
};
const mult = (id) => OFFERS.find((o) => o.id === id).mult;

test('acceptChance sobe com a oferta e com a moral, desce para quem está noutra equipa, e fica em [0,1]', () => {
  const g = base();
  const r = outro(g);
  const baixa = acceptChance(g, r.id, 'baixa', 'buy');
  const pedido = acceptChance(g, r.id, 'pedido', 'buy');
  const alta = acceptChance(g, r.id, 'alta', 'buy');
  expect(baixa).toBeLessThan(pedido);
  expect(pedido).toBeLessThan(alta);
  for (const c of [baixa, pedido, alta]) expect(c).toBeGreaterThanOrEqual(0.05) && expect(c).toBeLessThanOrEqual(0.95);
  const feliz = { ...g, riders: g.riders.map((x) => (x.id === r.id ? { ...x, moral: 90 } : x)) };
  const triste = { ...g, riders: g.riders.map((x) => (x.id === r.id ? { ...x, moral: 10 } : x)) };
  expect(acceptChance(feliz, r.id, 'pedido', 'buy')).toBeGreaterThan(acceptChance(triste, r.id, 'pedido', 'buy'));
  expect(acceptChance(g, r.id, 'pedido', 'renew')).toBeGreaterThan(pedido);
  expect(chanceLabel(0.8)).toBe('Provável');
  expect(chanceLabel(0.5)).toBe('Incerto');
  expect(chanceLabel(0.2)).toBe('Improvável');
});

test('comprar: é determinista e, se aceitar, paga a oferta; se recusar, não há transferência e fica bloqueado nesta janela', () => {
  const g = base();
  const r = outro(g);
  const res = negotiateBuy(g, r.id, 'alta', 2);
  expect(negotiateBuy(g, r.id, 'alta', 2).accepted).toBe(res.accepted);
  expect(res.chance).toBeCloseTo(acceptChance(g, r.id, 'alta', 'buy'), 10);
  if (res.accepted) {
    const comprado = res.game.riders.find((x) => x.id === r.id);
    expect(comprado.teamId).toBe('T0');
    expect(wageOf(comprado)).toBeCloseTo(salaryOf(comprado) * 1.15, 1);
  } else {
    expect(res.game.riders.find((x) => x.id === r.id).teamId).toBe('T3');
    expect(res.game.finance.reserve).toBe(g.finance.reserve);
    expect(negotiateBuy(res.game, r.id, 'alta', 2)).toMatchObject({ accepted: false, reason: expect.stringMatching(/recusou/) });
  }
});

test('nem todos aceitam: com a oferta baixa há recusas e com a alta há aceitações, em vários ciclistas', () => {
  const g = base();
  const alvos = g.riders.filter((r) => r.teamId !== 'T0' && r.teamId !== 'FREE' && r.id !== teamLeaderId(g.riders.filter((x) => x.teamId === r.teamId))).slice(0, 60);
  const taxa = (o) => alvos.filter((r) => negotiateBuy(g, r.id, o, 2).accepted).length / alvos.length;
  const [b, p, a] = [taxa('baixa'), taxa('pedido'), taxa('alta')];
  expect(b).toBeLessThan(p);
  expect(p).toBeLessThan(a);
  expect(b).toBeLessThan(0.7);
  expect(a).toBeGreaterThan(0.3);
});

test('renovar: aceita ou recusa; aceitar fixa o salário da oferta e conta na folha', () => {
  let g = base();
  const mine = g.riders.filter((r) => r.teamId === 'T0');
  g = { ...g, riders: g.riders.map((r) => (r.id === mine[0].id ? { ...r, contractEnd: 0 } : r)), finance: { ...g.finance, preseason: true } };
  expect(isExpired(g.riders.find((r) => r.id === mine[0].id), g.season)).toBe(true);
  const res = negotiateRenew(g, mine[0].id, 2, 'alta');
  if (res.accepted) {
    const r = res.game.riders.find((x) => x.id === mine[0].id);
    expect(r.contractEnd).toBe(g.season + 1);
    expect(r.salaryMult).toBe(mult('alta'));
    expect(payroll([r])).toBeCloseTo(salaryOf(r) * 1.15, 1);
  } else {
    expect(res.game.riders.find((x) => x.id === mine[0].id).contractEnd).toBe(0);
    expect(res.reason).toMatch(/recusou/);
  }
});

test('recusa de uma oferta que o orçamento não aguenta não gasta a tentativa', () => {
  const g = rich(startGame(5), 0.1);
  const r = outro(g);
  const res = negotiateBuy(g, r.id, 'alta', 2);
  expect(res.accepted).toBe(false);
  expect(res.reason).toMatch(/orçamento|reserva|indispon/i);
  expect(res.game.refused ?? []).not.toContain(r.id);
});

test('buyRider continua a executar a compra sem negociação (usado pelas rivais e pelos testes antigos)', () => {
  const g = base();
  const r = outro(g);
  expect(buyRider(g, r.id).riders.find((x) => x.id === r.id).teamId).toBe('T0');
  expect(activeSquad(g).length).toBeGreaterThan(0);
});

test('marketModel traz o pedido e 3 propostas com salário e probabilidade para cada linha', () => {
  const { marketModel } = require('../src/ui/viewmodel');
  const g = { ...base(), finance: { ...base().finance, preseason: true } };
  const m = marketModel(g);
  const linha = m.tabs.others[0];
  expect(linha.ask).toBeGreaterThan(0);
  expect(linha.offers.map((o) => o.id)).toEqual(['baixa', 'pedido', 'alta']);
  expect(linha.offers[0].wage).toBeLessThan(linha.offers[2].wage);
  expect(linha.offers[0].chance).toBeLessThan(linha.offers[2].chance);
  expect(['Provável', 'Incerto', 'Improvável']).toContain(linha.offers[1].chanceLabel);
  expect(linha.refused).toBe(false);
});
