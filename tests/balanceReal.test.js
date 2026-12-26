import { COURSES2026 } from '../src/courses2026';
import { medidaReal } from './helpers/medidaReal';

// Com os plantéis reais a UAE é a equipa mais forte: o jogador começa como favorito (ver spec do passo 2a).
// Medido com 20 jogos por prova: vitórias da UAE entre 45 % e 95 % (média ~0,73); Roubaix 0 % (o motor castiga o pavé,
// ver docs). Estes limites só apanham desequilíbrios grandes; a dificuldade fina fica para depois.
const N = 12;
const medidas = {};
beforeAll(() => {
  for (const c of COURSES2026) medidas[c.id] = medidaReal(c.id, N);
}, 600000);

test('ninguém chega com mais de 70 minutos de atraso (p90) em nenhuma prova', () => {
  for (const [id, m] of Object.entries(medidas)) expect([id, m.p90LateMin <= 70]).toEqual([id, true]);
});

test('a UAE não ganha sempre nem nunca: média de vitórias entre 0,15 e 0,9', () => {
  const media = Object.values(medidas).reduce((a, m) => a + m.win, 0) / COURSES2026.length;
  expect(media).toBeGreaterThan(0.15);
  expect(media).toBeLessThan(0.9);
});

test('a equipa tem sempre alguém no top 10 na maioria das provas', () => {
  const ok = Object.values(medidas).filter((m) => m.top10 >= 0.5).length;
  expect(ok).toBeGreaterThanOrEqual(7);
});

test('gregários à frente do líder: poucos, exceto em provas de grupo/sprint e pavé (conhecido do motor)', () => {
  const GRUPO = ['paris-roubaix', 'strade-bianche', 'cadel-evans-great-ocean-road', 'tour-of-bruges', 'copenhagen-sprint', 'cyclassics-hamburg', 'gp-quebec', 'gp-montreal', 'omloop-het-nieuwsblad'];
  const fora = Object.entries(medidas).filter(([id, m]) => !GRUPO.includes(id) && m.gregAhead > 1.5).map(([id]) => id);
  expect(fora).toEqual([]);
});
