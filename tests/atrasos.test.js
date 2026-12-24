import { createRace, stepKm, isFinished, results } from '../src/engine';
import { aiOrders } from '../src/ai';
import { generateField } from '../src/field';
import { sampleClassic } from '../src/course';

// Numa clássica que não é especialmente dura, ninguém chega com mais de 1 h de atraso e o pelotão do meio fica perto.
test('atrasos à chegada razoáveis', () => {
  for (const seed of [1, 2, 3, 4]) {
    const field = generateField(1);
    const s = createRace({ course: sampleClassic, riders: field.riders, playerTeamId: 'T0', seed });
    while (!isFinished(s)) {
      const riders = {};
      const teams = {};
      for (const t of field.teams) {
        const o = aiOrders(s, t.id);
        Object.assign(riders, o.riders);
        Object.assign(teams, o.teams);
      }
      stepKm(s, { riders, teams });
    }
    const r = results(s);
    const gap = (i) => (r[i].timeSec - r[0].timeSec) / 60;
    expect(gap(r.length - 1)).toBeLessThan(50);
    expect(gap(Math.floor(r.length * 0.9))).toBeLessThan(35);
  }
});
