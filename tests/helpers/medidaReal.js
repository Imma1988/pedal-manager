import { COURSES2026 } from '../../src/courses2026';
import { startGame, raceField, playerSuggestion } from '../../src/game';
import { createSession, tick, resume } from '../../src/ui/session';
import { isFinished, results } from '../../src/engine';

// Corre `n` jogos novos (seeds 1..n) na prova `courseId` com a convocatória sugerida e ordens por omissão.
// Devolve { win, top10, pos (média da melhor posição da equipa), leaderPos, p90LateMin, gregAhead } para a equipa T0.
export function medidaReal(courseId, n) {
  const idx = COURSES2026.findIndex((c) => c.id === courseId);
  const course = COURSES2026[idx];
  let win = 0;
  let top10 = 0;
  let pos = 0;
  let leaderPos = 0;
  let gregAhead = 0;
  const late = [];
  for (let seed = 1; seed <= n; seed++) {
    const g = startGame(seed);
    const field = raceField(g, idx, playerSuggestion(g, idx));
    const s = createSession({ seed: seed * 10 + idx, course, field });
    let guard = 0;
    while (!isFinished(s.state)) {
      tick(s);
      if (s.paused) resume(s);
      if (++guard > 3000) throw new Error('não termina');
    }
    const res = results(s.state);
    const mine = res.filter((r) => r.teamId === 'T0');
    const best = mine[0].position;
    if (best === 1) win++;
    if (best <= 10) top10++;
    pos += best;
    const leader = field.riders.find((r) => r.teamId === 'T0' && r.role === 'lider');
    const lp = res.find((r) => r.riderId === leader.id).position;
    leaderPos += lp;
    for (const x of res) {
      if (x.position >= lp) break;
      if (field.riders.find((q) => q.id === x.riderId).role === 'gregario') gregAhead++;
    }
    late.push((res[res.length - 1].timeSec - res[0].timeSec) / 60);
  }
  const sorted = [...late].sort((a, b) => a - b);
  return { win: win / n, top10: top10 / n, pos: pos / n, leaderPos: leaderPos / n, gregAhead: gregAhead / n, p90LateMin: sorted[Math.min(n - 1, Math.floor(n * 0.9))] };
}
