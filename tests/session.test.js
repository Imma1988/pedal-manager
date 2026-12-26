import { createSession, setPlayer, tick, resume, simulateRace } from '../src/ui/session';
import { isFinished, results } from '../src/engine';

test('a sessão pausa nos momentos-chave (e nos ataques de líderes rivais) e retoma a pedido', () => {
  const s = createSession({ seed: 1 });
  const pausas = [];
  let guard = 0;
  while (!isFinished(s.state)) {
    tick(s);
    if (s.paused) {
      pausas.push(s.state.km);
      resume(s);
    }
    if (++guard > 1000) throw new Error('não termina');
  }
  expect(pausas).toEqual([...pausas].sort((a, b) => a - b));
  expect(pausas).toContain(170);
  expect(pausas).toContain(186);
  expect(results(s.state)).toHaveLength(70);
});

// Corre uma corrida inteira e devolve as pausas por ataque: { km, ids, ordensAntes, ordensDepois, pausouDeNovo }.
function pausasPorAtaque(seed, antes) {
  const s = createSession({ seed });
  if (antes) antes(s);
  const out = [];
  let guard = 0;
  while (!isFinished(s.state)) {
    tick(s);
    if (s.paused && s.pauseRiderIds?.length) {
      const ids = s.pauseRiderIds;
      const km = s.state.km;
      const ordensAntes = ids.map((id) => s.state.riders.find((r) => r.id === id).order);
      resume(s);
      tick(s);
      const ordensDepois = ids.map((id) => s.state.riders.find((r) => r.id === id).order);
      out.push({ km, ids, ordensAntes, ordensDepois, texto: s.state.log.filter((e) => e.kind === 'momento').pop()?.text, pausouDeNovo: s.paused && s.pauseText !== 'Momento-chave: ordens' });
      if (s.paused) resume(s);
    } else if (s.paused) {
      resume(s);
    }
    if (++guard > 1000) throw new Error('não termina');
  }
  return out;
}

test('pausa ANTES de o ataque de um líder rival arrancar, quando ainda está no grupo', () => {
  const todas = [1, 2, 3].flatMap((seed) => pausasPorAtaque(seed));
  expect(todas.length).toBeGreaterThan(0);
  for (const p of todas) {
    expect(p.ordensAntes.every((o) => o !== 'atacar')).toBe(true); // ainda não atacou
    expect(p.ordensDepois.every((o) => o === 'atacar')).toBe(true); // ataca ao retomar
    expect(p.texto).toMatch(/vai atacar|vão atacar/);
    expect(p.pausouDeNovo).toBe(false); // não volta a pausar pelo mesmo ataque
  }
});

test('depois de uma pausa por ataque, só volta a pausar por ataque passados 3 km', () => {
  for (const seed of [1, 2, 3, 4]) {
    const km = pausasPorAtaque(seed).map((p) => p.km);
    for (let i = 1; i < km.length; i++) expect(km[i] - km[i - 1]).toBeGreaterThanOrEqual(3);
  }
});

test('o ataque do meu próprio líder (ordem minha) não pausa a corrida', () => {
  const pausas = pausasPorAtaque(1, (s) => setPlayer(s, { leader: 'atacar' })).filter((p) => p.km < 45);
  expect(pausas).toEqual([]);
});

test('só pára por um ataque se o atacante estiver perto do meu líder (90 s), não se vai muito longe', () => {
  const montar = (distSec) => {
    const s = createSession({ seed: 1 });
    s.state.km = 188; // início da subida final: um líder com energia 80 ataca
    const meu = s.state.riders.find((r) => r.teamId === 'T0' && r.role === 'lider');
    const rival = s.state.riders.find((r) => r.teamId === 'T1' && r.role === 'lider');
    for (const r of s.state.riders) if (r.role === 'lider' && r.teamId !== 'T0') r.energy = 10; // só o T1 pode atacar
    rival.energy = 80;
    rival.timeSec = meu.timeSec + distSec;
    s.nextMoment = s.moments.length; // sem momentos-chave
    return { s, rival };
  };
  const longe = montar(300);
  tick(longe.s);
  expect(longe.s.paused).toBe(false);
  const atras = montar(-300);
  tick(atras.s);
  expect(atras.s.paused).toBe(false);
  const perto = montar(40);
  tick(perto.s);
  expect(perto.s.paused).toBe(true);
  expect(perto.s.pauseRiderIds).toContain(perto.rival.id);
});

test('tick não avança enquanto está em pausa', () => {
  const s = createSession({ seed: 1 });
  while (!s.paused) tick(s);
  const km = s.state.km;
  tick(s);
  expect(s.state.km).toBe(km);
});

test('setPlayer muda as ordens do líder, gregários e esforço da equipa do jogador', () => {
  const s = createSession({ seed: 1 });
  setPlayer(s, { leader: 'atacar', gregarios: 'controlar', effort: 'alta' });
  tick(s);
  const mine = s.state.riders.filter((r) => r.teamId === 'T0');
  expect(mine.find((r) => r.role === 'lider').order).toBe('atacar');
  expect(mine.filter((r) => r.role === 'gregario').every((r) => r.order === 'controlar')).toBe(true);
  expect(s.state.teamEffort.T0).toBe('alta');
});

test('ordens inválidas para o papel são ignoradas pelo motor sem rebentar', () => {
  const s = createSession({ seed: 1 });
  setPlayer(s, { leader: 'fuga', gregarios: 'atacar' });
  expect(() => tick(s)).not.toThrow();
});

import { generateField } from '../src/field';

test('createSession usa o plantel recebido e respeita a fadiga', () => {
  const field = generateField(7, 'T0');
  const lider = field.riders.find((r) => r.teamId === 'T0' && r.role === 'lider');
  lider.fadiga = 50;
  const s = createSession({ seed: 1, field });
  expect(s.field).toBe(field);
  const r = s.state.riders.find((x) => x.id === lider.id);
  expect(r.fadiga).toBe(50);
  expect(r.energy).toBeCloseTo(85);
});

test('simulateRace dá o mesmo resultado que jogar até ao fim sem ordens e ignora as pausas', () => {
  const manual = createSession({ seed: 7 });
  let guard = 0;
  while (!isFinished(manual.state)) {
    tick(manual);
    if (manual.paused) resume(manual);
    if (++guard > 3000) throw new Error('não termina');
  }
  const auto = createSession({ seed: 7 });
  const r = simulateRace(auto);
  expect(r).toBe(auto.state);
  expect(isFinished(auto.state)).toBe(true);
  expect(auto.paused).toBe(false);
  expect(results(auto.state)).toEqual(results(manual.state));
});

test('simulateRace a meio da corrida continua com as ordens atuais', () => {
  const s = createSession({ seed: 7 });
  setPlayer(s, { leader: 'atacar', effort: 'alto' });
  for (let i = 0; i < 30; i++) tick(s);
  const km = s.state.km;
  simulateRace(s);
  expect(km).toBeLessThan(s.state.course.totalKm);
  expect(isFinished(s.state)).toBe(true);
  expect(results(s.state)).toHaveLength(70);
});
