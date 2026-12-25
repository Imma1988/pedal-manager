import { momentInfo, keyMoments, sampleClassic } from '../src/course';
import { createSession, tick, resume } from '../src/ui/session';
import { isFinished } from '../src/engine';

test('momentInfo explica cada momento-chave do percurso de teste', () => {
  expect(keyMoments(sampleClassic)).toEqual([170, 186]);
  expect(momentInfo(sampleClassic, 170)).toBe('Faltam 30 km para a meta');
  expect(momentInfo(sampleClassic, 186)).toBe('A subida decisiva começa daqui a 2 km (5 km a 8 %)');
});

test('ao pausar, a sessão escreve a linha do momento-chave no relato', () => {
  const s = createSession({ seed: 1 });
  const linhas = [];
  let guard = 0;
  while (!isFinished(s.state)) {
    tick(s);
    if (s.paused) {
      const e = s.state.log[s.state.log.length - 1];
      if (s.pauseRiderIds.length === 0) linhas.push(e); // as pausas por ataque de um líder rival têm quem vai atacar
      resume(s);
    }
    if (++guard > 1000) throw new Error('não termina');
  }
  expect(linhas.map((e) => e.kind)).toEqual(['momento', 'momento']);
  expect(linhas[0]).toMatchObject({ riderId: null, km: 170 });
  expect(linhas[0].text).toBe('Km 170: Faltam 30 km para a meta');
  expect(linhas[0].cause).toBe('A corrida parou: dá as tuas ordens');
  expect(linhas[1].text).toContain('subida decisiva');
});
