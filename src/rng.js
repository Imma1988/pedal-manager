// Gerador aleatório mulberry32 com estado em JSON puro: { s: number }.
export function createRngState(seed) {
  return { s: seed >>> 0 };
}

export function nextFloat(state) {
  state.s = (state.s + 0x6d2b79f5) >>> 0;
  let t = state.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
