import { createStorage } from '../src/storage';
import { startGame, GAME_VERSION } from '../src/game';

function memoria() {
  const m = new Map();
  return {
    data: m,
    getItem: async (k) => (m.has(k) ? m.get(k) : null),
    setItem: async (k, v) => void m.set(k, v),
    removeItem: async (k) => void m.delete(k),
  };
}
const KEY = 'pedal-manager:game';

test('guarda e carrega o mesmo jogo', async () => {
  const st = createStorage(memoria());
  const g = startGame(1);
  expect(await st.saveGame(g)).toBe(true);
  expect(await st.loadGame()).toEqual(g);
});

test('sem gravação devolve null', async () => {
  expect(await createStorage(memoria()).loadGame()).toBeNull();
});

test('JSON corrompido, versão desconhecida ou objeto incompleto devolvem null', async () => {
  const b = memoria();
  const st = createStorage(b);
  b.data.set(KEY, '{não é json');
  expect(await st.loadGame()).toBeNull();
  b.data.set(KEY, JSON.stringify({ ...startGame(1), version: GAME_VERSION + 1 }));
  expect(await st.loadGame()).toBeNull();
  const { calendar, ...semCalendario } = startGame(1);
  b.data.set(KEY, JSON.stringify(semCalendario));
  expect(await st.loadGame()).toBeNull();
  b.data.set(KEY, 'null');
  expect(await st.loadGame()).toBeNull();
});

test('falha do backend em saveGame devolve false e não lança; em loadGame devolve null', async () => {
  const mau = { getItem: async () => { throw new Error('x'); }, setItem: async () => { throw new Error('x'); }, removeItem: async () => { throw new Error('x'); } };
  const st = createStorage(mau);
  expect(await st.saveGame(startGame(1))).toBe(false);
  expect(await st.loadGame()).toBeNull();
  await expect(st.clearGame()).resolves.toBeUndefined();
});

test('clearGame apaga a gravação', async () => {
  const st = createStorage(memoria());
  await st.saveGame(startGame(1));
  await st.clearGame();
  expect(await st.loadGame()).toBeNull();
});

test('loadStatus distingue gravação antiga, ausente e corrompida', async () => {
  const b = memoria();
  const st = createStorage(b);
  expect(await st.loadStatus()).toEqual({ game: null, outdated: false });
  b.data.set(KEY, JSON.stringify({ ...startGame(1), version: 1 }));
  expect(await st.loadStatus()).toEqual({ game: null, outdated: true });
  b.data.set(KEY, '{não é json');
  expect(await st.loadStatus()).toEqual({ game: null, outdated: false });
  await st.saveGame(startGame(1));
  const r = await st.loadStatus();
  expect(r.outdated).toBe(false);
  expect(r.game.version).toBe(GAME_VERSION);
});

test('várias gravações: ranhuras separadas, listadas da mais recente e apagáveis', async () => {
  const st = createStorage(memoria());
  const a = startGame(1);
  const b = startGame(2, 'T5');
  await st.saveGame(a, 'a');
  await new Promise((r) => setTimeout(r, 5));
  await st.saveGame(b, 'b');
  expect((await st.loadGame('a')).seed).toBe(1);
  expect((await st.loadGame('b')).playerTeamId).toBe('T5');
  const l = await st.listSaves();
  expect(l.map((x) => x.id)).toEqual(['b', 'a']);
  await st.clearGame('b');
  expect((await st.listSaves()).map((x) => x.id)).toEqual(['a']);
  expect(await st.loadGame('b')).toBeNull();
});

test('a gravação antiga (ranhura main) aparece na lista e uma de outra versão vem como outdated', async () => {
  const b = memoria();
  const st = createStorage(b);
  b.data.set(KEY, JSON.stringify(startGame(1)));
  b.data.set(KEY + ':velho', JSON.stringify({ ...startGame(1), version: 1 }));
  b.data.set('pedal-manager:saves', JSON.stringify({ velho: 5 }));
  const l = await st.listSaves();
  expect(l.find((x) => x.id === 'main').game.seed).toBe(1);
  expect(l.find((x) => x.id === 'velho')).toMatchObject({ game: null, outdated: true });
});
