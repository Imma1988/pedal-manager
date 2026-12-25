// Convocatória: escolhe 7 de um plantel para uma prova, marca o líder e atribui os papéis do motor. Puro, sem React.
export const LINEUP_SIZE = 7;

const kmOf = (course, type) => course.segments.filter((s) => s.type === type).reduce((sum, s) => sum + s.km, 0);

// 'pave' (≥ 8 % do percurso), 'subidas' (subidas ≥ 6,5 %) ou 'sprint' (resto, final de sprint).
export function raceKind(course) {
  if (kmOf(course, 'pave') >= 0.08 * course.totalKm) return 'pave';
  if (kmOf(course, 'subida') >= 0.065 * course.totalKm) return 'subidas';
  return 'sprint';
}

const BASE = {
  pave: (a) => a.classicas + a.resistencia,
  subidas: (a) => a.montanha + a.classicas,
  sprint: (a) => a.sprint + a.resistencia,
};

// Pontuação do ciclista para a prova: atributos relevantes mais condição (forma acima de 70 ajuda, fadiga penaliza).
export function raceScore(rider, course) {
  return BASE[raceKind(course)](rider.attrs) + ((rider.forma ?? 70) - 70) * 0.2 - (rider.fadiga ?? 0) * 0.3;
}

const byScore = (course) => (a, b) => raceScore(b, course) - raceScore(a, course) || (a.id < b.id ? -1 : 1);

export const isAvailable = (rider) => !(rider.lesao > 0);

export function suggestLineup(riders, course) {
  const ranked = [...riders.filter(isAvailable)].sort(byScore(course));
  if (ranked.length < LINEUP_SIZE) {
    // Poucos disponíveis: completa com os menos lesionados.
    const hurt = riders.filter((r) => !isAvailable(r)).sort((a, b) => a.lesao - b.lesao || byScore(course)(a, b));
    ranked.push(...hurt);
  }
  const chosen = ranked.slice(0, LINEUP_SIZE);
  return { riderIds: chosen.map((r) => r.id), leaderId: chosen[0].id };
}

export function validLineup(riders, lineup) {
  if (!lineup || !Array.isArray(lineup.riderIds) || lineup.riderIds.length !== LINEUP_SIZE) return false;
  if (new Set(lineup.riderIds).size !== LINEUP_SIZE) return false;
  const byId = new Map(riders.map((r) => [r.id, r]));
  const teams = new Set();
  for (const id of lineup.riderIds) {
    const r = byId.get(id);
    if (!r || !isAvailable(r)) return false;
    teams.add(r.teamId);
  }
  return teams.size === 1 && lineup.riderIds.includes(lineup.leaderId);
}

// Os 7 ciclistas da convocatória, com `role`: líder, o melhor sprint dos outros 6 (sprinter) e gregários.
export function assignRoles(riders, lineup) {
  const byId = new Map(riders.map((r) => [r.id, r]));
  const picked = lineup.riderIds.map((id) => byId.get(id));
  const others = picked.filter((r) => r.id !== lineup.leaderId);
  const sprinter = [...others].sort((a, b) => b.attrs.sprint - a.attrs.sprint || (a.id < b.id ? -1 : 1))[0];
  return picked.map((r) => ({ ...r, role: r.id === lineup.leaderId ? 'lider' : r.id === sprinter.id ? 'sprinter' : 'gregario' }));
}
