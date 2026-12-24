import { createRngState, nextFloat } from './rng';

const NOMES = ['Marco', 'Tiago', 'Luca', 'Jonas', 'Pedro', 'Rui', 'Hugo', 'Mateo', 'Nuno', 'Diogo', 'Elias', 'Ivo'];
const APELIDOS = ['Silva', 'Costa', 'Rossi', 'Dubois', 'Keller', 'Moreau', 'Santos', 'Novak', 'Bruno', 'Vidal', 'Lopes', 'Ferrer'];
const EQUIPAS = ['Aurora', 'Falcão', 'Tramontana', 'Basalto', 'Marés', 'Cipreste', 'Ventania', 'Alvorada', 'Granito', 'Cometa'];
const ATRIBUTOS = ['montanha', 'contrarrelogio', 'sprint', 'classicas', 'resistencia', 'descida'];

const score = (r) => (r.attrs.montanha + r.attrs.classicas) / 2;

function randomAttrs(rng, min, max) {
  const attrs = {};
  for (const a of ATRIBUTOS) attrs[a] = Math.round(min + nextFloat(rng) * (max - min));
  return attrs;
}

export function generateField(seed, playerTeamId = 'T0', { leaderRank = 3 } = {}) {
  const rng = createRngState(seed);
  const teams = [];
  const riders = [];
  for (let t = 0; t < 10; t++) {
    const teamId = `T${t}`;
    const riderIds = [];
    for (let n = 0; n < 7; n++) {
      const isLeader = n === 0;
      const id = `${teamId}-R${n}`;
      const nome = NOMES[Math.floor(nextFloat(rng) * NOMES.length)];
      const apelido = APELIDOS[Math.floor(nextFloat(rng) * APELIDOS.length)];
      riders.push({
        id,
        teamId,
        name: `${nome} ${apelido}`,
        attrs: isLeader ? randomAttrs(rng, 55, 95) : randomAttrs(rng, 35, 80),
        role: isLeader ? 'lider' : n === 1 ? 'sprinter' : 'gregario',
      });
      riderIds.push(id);
    }
    teams.push({ id: teamId, name: EQUIPAS[t], riderIds });
  }

  // O líder do jogador passa a ter os atributos do líder do lugar `leaderRank` (por omissão o 3.º: um favorito, não o maior).
  const leaders = riders.filter((r) => r.role === 'lider').sort((a, b) => score(b) - score(a));
  const mine = leaders.find((r) => r.teamId === playerTeamId);
  const third = leaders[leaderRank - 1];
  if (mine && mine !== third) {
    const tmp = mine.attrs;
    mine.attrs = third.attrs;
    third.attrs = tmp;
  }
  // Sprint à medida: o do mesmo lugar entre os outros líderes.
  if (mine) {
    const sprints = leaders.filter((r) => r !== mine).map((r) => r.attrs.sprint).sort((a, b) => b - a);
    mine.attrs.sprint = sprints[Math.min(leaderRank, sprints.length) - 1];
  }
  return { teams, riders };
}
