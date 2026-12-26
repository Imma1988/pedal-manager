import { GAME_VERSION } from './game';

// Gravação do jogo. Puro: recebe o "backend" (AsyncStorage na app, um Map nos testes). Nunca lança:
// uma gravação falhada devolve false e uma gravação ausente, corrompida ou de outra versão devolve null.
const KEY = 'pedal-manager:game'; // ranhura 'main' (a gravação única de antes continua a valer)
const INDEX = 'pedal-manager:saves'; // { [ranhura]: instante da última gravação }
export const MAIN_SLOT = 'main';
const keyOf = (slot) => (slot === MAIN_SLOT ? KEY : `${KEY}:${slot}`);
export const newSlotId = () => `s${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

const valido = (g) =>
  g && typeof g === 'object' && g.version === GAME_VERSION && Array.isArray(g.calendar) && Array.isArray(g.riders) && Array.isArray(g.teams);

export function createStorage(backend) {
  const readIndex = async () => {
    try {
      const raw = await backend.getItem(INDEX);
      const v = raw == null ? {} : JSON.parse(raw);
      return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    } catch {
      return {};
    }
  };
  return {
    async saveGame(game, slot = MAIN_SLOT) {
      try {
        await backend.setItem(keyOf(slot), JSON.stringify(game));
        const index = await readIndex();
        index[slot] = Date.now();
        await backend.setItem(INDEX, JSON.stringify(index));
        return true;
      } catch {
        return false;
      }
    },
    async loadGame(slot = MAIN_SLOT) {
      try {
        const raw = await backend.getItem(keyOf(slot));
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
    // Todas as gravações, da mais recente para a mais antiga. Uma de outra versão vem com `game: null` e `outdated: true`.
    async listSaves() {
      try {
        const index = await readIndex();
        const ids = new Set([MAIN_SLOT, ...Object.keys(index)]);
        const out = [];
        for (const id of ids) {
          const raw = await backend.getItem(keyOf(id));
          if (raw == null) continue;
          try {
            const game = JSON.parse(raw);
            if (valido(game)) out.push({ id, game, outdated: false, at: index[id] ?? 0 });
            else out.push({ id, game: null, outdated: !!game && typeof game === 'object' && Array.isArray(game.calendar), at: index[id] ?? 0 });
          } catch {
            // gravação corrompida: ignora
          }
        }
        return out.sort((a, b) => b.at - a.at);
      } catch {
        return [];
      }
    },
    async clearGame(slot = MAIN_SLOT) {
      try {
        await backend.removeItem(keyOf(slot));
        const index = await readIndex();
        delete index[slot];
        await backend.setItem(INDEX, JSON.stringify(index));
      } catch {
        // sem efeito: não há nada a apagar se o armazenamento falhar
      }
    },
  };
}
