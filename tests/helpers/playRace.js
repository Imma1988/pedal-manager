import { createSession, tick, resume, simulateEntry } from '../../src/ui/session';
import { isFinished } from '../../src/engine';
import { courseOf, raceField, raceSeed } from '../../src/game';

// Joga a prova `index` (clássica ou volta inteira) e devolve o jogo com a prova fechada.
export const playEntry = (game, index) => simulateEntry(game, index);

// Corre a prova `index` do calendário do jogo até ao fim (sem ordens do jogador) e devolve o estado final da corrida.
export function playRace(game, index) {
  const course = courseOf(game, index);
  const s = createSession({ seed: raceSeed(game, index), course, field: raceField(game, index), playerTeamId: game.playerTeamId });
  let guard = 0;
  while (!isFinished(s.state)) {
    tick(s);
    if (s.paused) resume(s);
    if (++guard > 3000) throw new Error('a corrida não termina');
  }
  return s.state;
}
