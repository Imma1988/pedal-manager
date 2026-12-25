import { createSession, setPlayer, tick, resume } from '../src/ui/session';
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

// Corre uma corrida inteira e devolve as pausas: { km, text, rivalLeaderAttack }.
function pausasDe(seed, antes) {
  const s = createSession({ seed });
  if (antes) antes(s);
  const out = [];
  let guard = 0;
  while (!isFinished(s.state)) {
    tick(s);
    if (s.paused) {
      const recent = s.state.log.filter((e) => e.kind === 'ataque' && s.state.km - e.km <= 1);
      const rival = recent.find((e) => {
        const r = s.state.riders.find((x) => x.id === e.riderId);
        return r.role === 'lider' && r.teamId !== 'T0';
      });
      out.push({ km: s.state.km, text: s.pauseText, rival });
      resume(s);
    }
    if (++guard > 1000) throw new Error('não termina');
  }
  return out;
}

test('pausa quando um líder rival ataca, e diz quem ataca', () => {
  const todas = [1, 2, 3].flatMap((seed) => pausasDe(seed));
  const porAtaque = todas.filter((p) => p.rival);
  expect(porAtaque.length).toBeGreaterThan(0);
  for (const p of porAtaque) expect(p.text).toMatch(/ataca/);
});

test('depois de uma pausa por ataque, só volta a pausar por ataque passados 3 km', () => {
  for (const seed of [1, 2, 3, 4]) {
    const km = pausasDe(seed).filter((p) => p.rival).map((p) => p.km);
    for (let i = 1; i < km.length; i++) expect(km[i] - km[i - 1]).toBeGreaterThanOrEqual(3);
  }
});

test('o ataque do meu próprio líder (ordem minha) não pausa a corrida', () => {
  const pausas = pausasDe(1, (s) => setPlayer(s, { leader: 'atacar' })).filter((p) => p.km < 45);
  expect(pausas).toEqual([]);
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
