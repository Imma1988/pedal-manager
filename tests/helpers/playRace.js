import { createSession, tick, resume } from '../../src/ui/session';
import { isFinished } from '../../src/engine';
import { courseById } from '../../src/courses2026';
import { raceField, raceSeed } from '../../src/game';

// Corre a prova `index` do calendário do jogo até ao fim (sem ordens do jogador) e devolve o estado final da corrida.
export function playRace(game, index) {
  const course = courseById(game.calendar[index].courseId);
  const s = createSession({ seed: raceSeed(game, index), course, field: raceField(game, index), playerTeamId: game.playerTeamId });
  let guard = 0;
  while (!isFinished(s.state)) {
    tick(s);
    if (s.paused) resume(s);
    if (++guard > 3000) throw new Error('a corrida não termina');
  }
  return s.state;
}
