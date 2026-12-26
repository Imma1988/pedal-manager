import { FATIGUE } from './game';

// Condição por dias (fadiga, forma, moral, lesões). Puro. Todos os valores são estimativas de jogo.
// Intervalo de referência: o carry da fadiga (por prova) refere-se a 14 dias entre provas.
export const REF_DAYS = 14; // estimativa de jogo
export const INJURY_DAYS_PER_RACE = 10; // estimativa de jogo
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round1 = (v) => Math.round(v * 10) / 10;

// Aplica `days` dias de descanso a um ciclista. `ctx.carry`: carry por prova do nível de treino; `ctx.formaBonus`: bónus de forma-alvo.
export function restDays(rider, days, ctx = {}) {
  if (days <= 0) return rider;
  const carry = ctx.carry ?? FATIGUE.carry;
  const fadiga = Math.round(rider.fadiga * Math.pow(carry, days / REF_DAYS));
  const alvo = clamp(70 + 0.25 * (45 - fadiga) + (ctx.formaBonus ?? 0), 30, 100);
  const forma = clamp(round1(rider.forma + (alvo - rider.forma) * (1 - Math.pow(0.93, days))), 30, 100);
  const moral = clamp(round1(rider.moral + (50 - rider.moral) * (1 - Math.pow(0.97, days))), 0, 100);
  return { ...rider, fadiga, forma, moral, lesao: Math.max(0, (rider.lesao ?? 0) - days) };
}

// Efeito de uma corrida: desgaste, forma e moral (quem não correu perde um pouco de moral).
export function afterRace(rider, { spent = 0, position = null, raced = false }) {
  if (!raced) return { ...rider, moral: clamp(rider.moral - 0.5, 0, 100) };
  const fadiga = clamp(Math.round(rider.fadiga + FATIGUE.perSpent * spent), 0, FATIGUE.max);
  let forma = rider.forma;
  if (position !== null && position <= 10) forma += 4;
  else if (rider.fadiga >= 50) forma -= 3;
  let moral = rider.moral;
  if (position === 1) moral += 8;
  else if (position !== null && position <= 3) moral += 5;
  else if (position !== null && position <= 10) moral += 3;
  else moral -= 1;
  return { ...rider, fadiga, forma: clamp(forma, 30, 100), moral: clamp(moral, 0, 100) };
}
