import { startGame, startSeason, finishRace, newSeason, acceptOffer } from '../../src/game';
import { mainAttr } from '../../src/data/attributes';
import { renewAll } from '../../src/market';
import { playRace } from './playRace';

const abrir = (game) => {
  const g = renewAll(game);
  const n = startSeason(g, 'normal');
  return n.finance.preseason ? startSeason(g, 'basico') : n;
};

// Joga `n` épocas completas (corridas reais, tudo em automático) e devolve, por época:
// media (média do atributo principal de todos), top7 (média do atributo principal dos 7 melhores da UAE),
// reformas, lesoes (por prova, no pelotão todo), minEquipa (menor plantel).
export function simEpocas(seed, n) {
  let g = abrir(startGame(seed));
  const out = { media: [], top7: [], reformas: [], lesoes: [], minEquipa: [] };
  const stats = (game) => {
    const main = (r) => r.attrs[mainAttr(r.type)];
    out.media.push(game.riders.reduce((s, r) => s + main(r), 0) / game.riders.length);
    const mine = game.riders.filter((r) => r.teamId === game.playerTeamId).map(main).sort((a, b) => b - a).slice(0, 7);
    out.top7.push(mine.reduce((s, x) => s + x, 0) / 7);
    out.minEquipa.push(Math.min(...game.teams.map((t) => t.riderIds.length)));
  };
  stats(g);
  for (let e = 0; e < n; e++) {
    let hurt = 0;
    for (let i = 0; i < g.calendar.length; i++) {
      g = finishRace(g, i, playRace(g, i));
      hurt += g.calendar[i].result.progress.injuries.length;
    }
    out.lesoes.push(hurt / g.calendar.length);
    g = newSeason(g);
    if (g.finance.dismissed) g = acceptOffer(g, g.finance.offers[0].teamId);
    g = abrir(g);
    out.reformas.push(g.report.retired.length);
    stats(g);
  }
  return out;
}
