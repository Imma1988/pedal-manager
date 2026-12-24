// Ritmo da corrida estilo CM 01/02: km sem história passam depressa,
// km com acção abrandam para dar tempo de reagir. Só afecta o ecrã, não o motor.
// Durações em segundos a velocidade ×1; o ecrã divide pela velocidade escolhida.
export const DELAY = {
  quiet: 0.25, // nada de relevante
  minor: 1, // rival descola-se ou é apanhado
  rival: 2.5, // ataque, fuga ou queda de um rival
  mine: 4, // qualquer evento da minha equipa
  decisiveMin: 2, // mínimo na parte decisiva
};
export const DECISIVE_KM = 40; // últimos km da prova

const RIVAL_MAJOR = ['ataque', 'fuga', 'queda'];

// events: eventos do km que acabou de passar. isMine(riderId): o ciclista é da minha equipa?
export function kmDelay(events, isMine, km, totalKm) {
  let d = DELAY.quiet;
  for (const e of events) {
    let v = DELAY.minor;
    if (isMine(e.riderId)) v = DELAY.mine;
    else if (RIVAL_MAJOR.includes(e.kind)) v = DELAY.rival;
    if (v > d) d = v;
  }
  if (km >= totalKm - DECISIVE_KM) d = Math.max(d, DELAY.decisiveMin);
  return d;
}
