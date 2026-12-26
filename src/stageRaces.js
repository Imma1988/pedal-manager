import { make, P, S, Sf } from './courses2026';

// Voltas por etapas. Só Paris-Nice 2026 (edição masculina). Percursos como as clássicas: subidas reais e o resto estimado
// (docs/superpowers/specs/2026-12-26-paris-nice-fontes.md). O percurso de 2027 ainda não está publicado: repete-se este.
const SRC = [
  'https://www.cyclingstage.com/paris-nice-2026/route-pn-2026',
  'https://www.domestiquecycling.com/en/features/paris-nice-2026-route-stage-by-stage-guide/',
  'https://www.cyclingnews.com/pro-cycling/races/paris-nice-2026-route-revealed-including-team-time-trial-that-could-be-vital-pre-tour-de-france-testing-ground',
];
const GAP = [[Infinity, 'plano']];
const HILLS = [[Infinity, 'colinas']];

const stage = (n, name, spec, pace, kind) =>
  make({ id: `paris-nice-${n}`, name: `Paris-Nice, etapa ${n}: ${name}`, source: SRC, fonte: 'secundária', pace, extra: { stageNo: n, stageKind: kind, ttt: kind === 'cre' }, ...spec });

// `pace` calibrado (valores de jogo) para o tempo do vencedor ficar perto de uma média típica: ~42 km/h nas etapas de colinas, ~44 na plana, ~53 no contrarrelógio por equipas, ~38–40 nas de montanha. Não são tempos oficiais.
const STAGES = [
  stage(1, 'Achères – Carrières-sous-Poissy', {
    officialKm: 171, filler: HILLS, finalKm: 1,
    estimatedFields: ['Gargenville (posição)', 'Vaux-sur-Seine (posição)', 'Chanteloup (passagens)'],
    features: [S('Gargenville', 92, 2.5, 4.8), S('Vaux-sur-Seine', 106, 1.4, 7), Sf('Chanteloup-les-Vignes', 140, 1.1, 8.3), Sf('Chanteloup-les-Vignes (2.ª passagem)', 161, 1.1, 8.3)],
  }, 1.28, 'colinas'),
  stage(2, 'Épône – Montargis', {
    officialKm: 187, filler: GAP, finalKm: 1, estimatedFields: ['Mesnuls (posição aproximada)'],
    features: [S('Mesnuls', 30, 1.3, 5.6), S('Villeconin', 81, 1, 6.1), S('Pressoir', 113.4, 1, 6.5)],
  }, 1.17, 'plana'),
  stage(3, 'Cosne-Cours-sur-Loire – Pouilly-sur-Loire', {
    officialKm: 23.5, filler: HILLS, finalKm: 1, estimatedFields: ['ondulações'], features: [],
  }, 1.59, 'cre'),
  stage(4, 'Bourges – Uchon', {
    officialKm: 195, filler: HILLS, finalKm: 1, estimatedFields: ['ordem das subidas (fontes divergem)'],
    features: [S('Croix des Cerisiers', 127, 6.2, 4.3), Sf('Croix de la Libération (Autun)', 172, 4.6, 5.3), S('Signal d\'Uchon', 186, 8, 4.5)],
  }, 1.2, 'montanha'),
  stage(5, 'Cormoranche-sur-Saône – Colombier-le-Vieux', {
    officialKm: 206, filler: HILLS, finalKm: 2, estimatedFields: ['Trèves (posição)', 'Échalas (só numa fonte)'],
    features: [S('Lentilly', 57.7, 2.3, 4.7), S('Échalas', 95.3, 4.7, 5.1), Sf('Trèves', 135, 2.3, 6), Sf('Sécheras', 172.5, 3.9, 7), Sf('Saint-Jean-de-Muzols', 186.1, 2.2, 11), Sf('Saint-Barthélemy-le-Plain', 196.9, 3.2, 7.6)],
  }, 1.2, 'montanha'),
  stage(6, 'Barbentane – Apt', {
    officialKm: 179, filler: HILLS, finalKm: 1, estimatedFields: [],
    features: [Sf('Saint-Rémy-de-Provence', 25, 2.5, 5), Sf('Bonnieux', 104, 2.6, 4.6), Sf('Aire Deï Masco', 146, 7.1, 4.4), Sf('Subida do sprint', 163, 2.7, 5.3), Sf('Saignon', 174.5, 4, 5)],
  }, 1.24, 'colinas'),
  stage(7, 'Nice – Auron', {
    officialKm: 139, filler: HILLS, finalKm: 1, estimatedFields: ['troço intermédio (colinas genéricas)'],
    features: [S('Carros', 7, 7, 5.1), Sf('Bouyon', 24.4, 1.7, 6.1), S('Auron', 130.7, 7.3, 7.2)],
  }, 1.11, 'montanha'),
  stage(8, 'Nice – Nice', {
    officialKm: 129, filler: HILLS, finalKm: 1, estimatedFields: ['Aspremont (posição)'],
    features: [Sf('Col de la Porte', 50, 7, 7.2), Sf('Châteauneuf-Villevieille', 83, 6.6, 6.6), Sf('Aspremont', 100, 3.8, 4.1), Sf('Linguador', 110, 3.3, 8.8)],
  }, 1.19, 'montanha'),
];

export const PARIS_NICE = { id: 'paris-nice', name: 'Paris-Nice', stages: STAGES };
export const STAGE_RACES = [PARIS_NICE];
export const isStageRace = (courseId) => STAGE_RACES.some((r) => r.id === courseId);
export const stageRaceById = (courseId) => STAGE_RACES.find((r) => r.id === courseId);
export const stageCourseById = (id) => STAGE_RACES.flatMap((r) => r.stages).find((c) => c.id === id);

// Valores de jogo (estimativas): pontos das 3 primeiras de cada etapa; prémios relativos a `prizeFor` (geral ×2, etapa ×0,25).
export const STAGE_POINTS = [8, 5, 3];
export const GC_PRIZE_FACTOR = 2;
export const STAGE_PRIZE_FACTOR = 0.25;
export const TTT_NTH = 4; // estimativa de jogo: conta o tempo do 4.º ciclista da equipa

const byTime = (a, b) => a.timeSec - b.timeSec || (a.riderId < b.riderId ? -1 : 1);
const renumber = (list) => list.map((r, i) => ({ ...r, position: i + 1 }));

// Contrarrelógio por equipas: cada equipa recebe, para todos os seus ciclistas, o tempo do `nth`-ésimo a cortar a meta
// (ou o do último, se a equipa tiver menos). `positions`: resultado individual do motor.
export function teamTimeTrialResults(positions, nth = TTT_NTH) {
  const byTeam = new Map();
  for (const p of [...positions].sort(byTime)) {
    if (!byTeam.has(p.teamId)) byTeam.set(p.teamId, []);
    byTeam.get(p.teamId).push(p);
  }
  const out = [];
  for (const list of byTeam.values()) {
    const t = list[Math.min(nth, list.length) - 1].timeSec;
    for (const p of list) out.push({ ...p, timeSec: t });
  }
  return renumber(out.sort(byTime));
}

// Classificação geral: soma dos tempos de quem fez todas as etapas e não abandonou. Desempate: posição na última etapa, depois id.
export function generalClassification(stageResults, outIds = []) {
  if (!stageResults.length) return [];
  const out = new Set(outIds);
  const last = new Map(stageResults[stageResults.length - 1].map((p) => [p.riderId, p.position]));
  const total = new Map();
  const counts = new Map();
  for (const stage of stageResults) {
    for (const p of stage) {
      if (out.has(p.riderId)) continue;
      const t = total.get(p.riderId) ?? { riderId: p.riderId, teamId: p.teamId, timeSec: 0 };
      t.timeSec += p.timeSec;
      total.set(p.riderId, t);
      counts.set(p.riderId, (counts.get(p.riderId) ?? 0) + 1);
    }
  }
  const all = [...total.values()].filter((r) => counts.get(r.riderId) === stageResults.length);
  all.sort((a, b) => a.timeSec - b.timeSec || (last.get(a.riderId) ?? 999) - (last.get(b.riderId) ?? 999) || (a.riderId < b.riderId ? -1 : 1));
  return renumber(all);
}
