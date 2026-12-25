import { COURSES2026 } from '../../src/courses2026';
import { generateField } from '../../src/field';
import { createSession, tick, resume } from '../../src/ui/session';
import { isFinished, results } from '../../src/engine';

// Corre `n` corridas de um percurso com o líder do jogador de força `leaderRank` e ordens por omissão.
// Devolve { win, top10, pos (média), winnerH (mediana, horas), p90LateMin, gregAhead (média de gregários à frente do líder) }.
export function medida(courseId, leaderRank, n, { pace } = {}) {
  const base = COURSES2026.find((c) => c.id === courseId);
  const course = pace ? { ...base, pace } : base;
  let wins = 0;
  let top10 = 0;
  let posSum = 0;
  let gregAhead = 0;
  const winnerH = [];
  const late = [];
  for (let seed = 1; seed <= n; seed++) {
    const field = generateField(seed, 'T0', { leaderRank });
    const s = createSession({ seed, course, field });
    let guard = 0;
    while (!isFinished(s.state)) {
      tick(s);
      if (s.paused) resume(s);
      if (++guard > 3000) throw new Error('não termina');
    }
    const res = results(s.state);
    const mine = res.find((r) => r.riderId === 'T0-R0');
    if (mine.position === 1) wins++;
    if (mine.position <= 10) top10++;
    posSum += mine.position;
    for (const x of res) {
      if (x.position >= mine.position) break;
      if (field.riders.find((q) => q.id === x.riderId).role === 'gregario') gregAhead++;
    }
    winnerH.push(res[0].timeSec / 3600);
    late.push((res[res.length - 1].timeSec - res[0].timeSec) / 60);
  }
  const sorted = (a) => [...a].sort((x, y) => x - y);
  const q = (a, p) => sorted(a)[Math.min(a.length - 1, Math.floor(a.length * p))];
  return { win: wins / n, top10: top10 / n, pos: posSum / n, winnerH: q(winnerH, 0.5), p90LateMin: q(late, 0.9), gregAhead: gregAhead / n };
}
