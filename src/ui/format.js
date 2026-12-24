import { C } from './theme';

export function fmtTime(sec) {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

export const fmtGap = (sec) => (sec <= 0 ? 'Frente' : `+${fmtTime(sec)}`);

// Energia: verde confortável, laranja a descer, vermelho no limite.
export function energyColor(e) {
  if (e >= 55) return C.good;
  if (e >= 30) return C.warn;
  return C.bad;
}

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
