import { createSession, setPlayer, tick, resume } from '../src/ui/session';
import { isFinished, results } from '../src/engine';

test('a sessão pausa em cada momento-chave e retoma a pedido', () => {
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
  expect(pausas).toEqual([170, 186]);
  expect(results(s.state)).toHaveLength(70);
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
