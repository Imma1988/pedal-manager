import { GAME_VERSION } from './game';

// Gravação do jogo. Puro: recebe o "backend" (AsyncStorage na app, um Map nos testes). Nunca lança:
// uma gravação falhada devolve false e uma gravação ausente, corrompida ou de outra versão devolve null.
const KEY = 'pedal-manager:game';

const valido = (g) =>
  g && typeof g === 'object' && g.version === GAME_VERSION && Array.isArray(g.calendar) && Array.isArray(g.riders) && Array.isArray(g.teams);

export function createStorage(backend) {
  return {
    async saveGame(game) {
      try {
        await backend.setItem(KEY, JSON.stringify(game));
        return true;
      } catch {
        return false;
      }
    },
    async loadGame() {
      try {
        const raw = await backend.getItem(KEY);
        if (raw == null) return null;
        const game = JSON.parse(raw);
        return valido(game) ? game : null;
      } catch {
        return null;
      }
    },
    // Como loadGame, mas diz se havia uma gravação de outra versão (que já não se pode continuar).
    async loadStatus() {
      try {
        const raw = await backend.getItem(KEY);
        if (raw == null) return { game: null, outdated: false };
        const game = JSON.parse(raw);
        if (valido(game)) return { game, outdated: false };
        return { game: null, outdated: !!game && typeof game === 'object' && Array.isArray(game.calendar) && game.version !== GAME_VERSION };
      } catch {
        return { game: null, outdated: false };
      }
    },
    async clearGame() {
      try {
        await backend.removeItem(KEY);
      } catch {
        // sem efeito: não há nada a apagar se o armazenamento falhar
      }
    },
  };
}
