import { createRace, stepKm } from '../src/engine';
import { aiOrders } from '../src/ai';
import { generateField } from '../src/field';
import { sampleClassic } from '../src/course';

function ateKm(seed, km) {
  const field = generateField(1);
  const s = createRace({ course: sampleClassic, riders: field.riders, playerTeamId: 'T0', seed });
  while (s.km < km) {
    const riders = {};
    const teams = {};
    for (const t of field.teams) {
      const o = aiOrders(s, t.id);
      Object.assign(riders, o.riders);
      Object.assign(teams, o.teams);
    }
    stepKm(s, { riders, teams });
  }
  return s;
}

test('no plano do início ninguém com energia se descola do pelotão', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const s = ateKm(seed, 40); // os primeiros 40 km são planos
    const quedas = s.log.filter((e) => e.kind === 'descolou');
    const comEnergia = quedas.filter((e) => s.riders.find((r) => r.id === e.riderId).energy > 60);
    expect(comEnergia.map((e) => `${e.riderId}@${e.km}`)).toEqual([]);
  }
});
