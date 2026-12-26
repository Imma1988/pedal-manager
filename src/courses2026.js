import { buildCourse } from './course';

// Percursos réplica das clássicas de 2026 (edição masculina).
// Fiéis à distância, à ordem e posição das subidas e dos sectores de pavé/terra e à meta; as ligações
// (plano/ondulado/descidas) são aproximadas, por isso todos levam `estimate: true`. Os km das fontes
// arredondam-se para troços inteiros de 1 km (o motor avança de km em km), logo há ±1 km de erro por elemento.
// Terra (gravel) modela-se como `pave`. A terra e as subidas curtas são sempre estimativas.

const GRAD = { plano: 0, colinas: 0, pave: 0, descida: -5, final: 0 };

// Constrói os troços a partir de elementos reais. Cada elemento: { type, len, gradient, start } ou { ..., end }
// (`end` = km do cume, `start = end - len`). Os intervalos sem elemento enchem-se com `filler`
// ([[kmAté, tipo], ...]); depois de uma subida de 3+ km entra uma descida de metade do comprimento.
// Os últimos `finalKm` km são sempre `final`.
function fromFeatures({ officialKm, filler, finalKm = 2, features }) {
  const totalKm = Math.round(officialKm);
  const limit = totalKm - finalKm;
  const feats = features
    .map((f) => ({ ...f, start: f.end !== undefined ? f.end - f.len : f.start }))
    .sort((a, b) => a.start - b.start);
  const segs = [];
  let pos = 0;

  const fillerAt = (km) => filler.find(([upTo]) => km < upTo)[1];
  const addFiller = (from, to) => {
    let a = from;
    const last = segs[segs.length - 1];
    if (last && last.type === 'subida' && last.km >= 3 && to - a >= 2) {
      const d = Math.min(Math.ceil(last.km / 2), to - a - 1);
      segs.push({ type: 'descida', km: d, gradient: GRAD.descida });
      a += d;
    }
    while (a < to) {
      let b = to;
      for (const [upTo] of filler) if (upTo > a && upTo < b) b = upTo;
      const type = fillerAt(a);
      segs.push({ type, km: b - a, gradient: GRAD[type] });
      a = b;
    }
  };

  for (const f of feats) {
    const s = Math.max(Math.round(f.start), pos);
    let e = Math.round(f.start + f.len);
    if (s >= limit) continue;
    if (e <= s) {
      // Subidas curtas e duras contam sempre (1 km); sectores de pavé/terra só se tiverem pelo menos 500 m.
      if (f.type !== 'subida' && f.len < 0.5) continue;
      e = s + 1;
    }
    e = Math.min(e, limit);
    if (s > pos) addFiller(pos, s);
    segs.push({ type: f.type, km: e - s, gradient: f.gradient ?? GRAD[f.type] });
    pos = e;
  }
  if (pos < limit) addFiller(pos, limit);
  segs.push({ type: 'final', km: finalKm, gradient: 0 });
  balanceGradients(segs);
  return segs;
}

// A inclinação só serve para desenhar o perfil: cada subida cria uma "dívida" de altitude que as descidas (até 12 %) e,
// mais devagar, os outros troços (até 4 %) vão devolvendo, para o perfil não derivar. O `final` não devolve nada:
// quem acaba em subida (Strade Bianche, Flèche) acaba em cima.
function balanceGradients(segs) {
  let debt = 0;
  for (const s of segs) {
    if (s.type === 'subida') debt += s.km * s.gradient;
    else if (s.type !== 'final') {
      const pay = Math.min(debt, (s.type === 'descida' ? 12 : 4) * s.km);
      s.gradient = pay > 0 ? 0 - Math.round((pay / s.km) * 10) / 10 + 0 : 0;
      debt -= pay;
    }
  }
}

// Velocidade média calibrada (`pace`, ver motor): faz o tempo do vencedor ficar perto do tempo típico da prova real
// (alvos aproximados: Strade Bianche ~5,0 h, Sanremo ~6,6 h, Flandres ~6,2 h, Roubaix ~5,4 h, Amstel ~5,8 h, Flèche ~4,9 h,
// Liège ~6,1 h; Lombardia 5,8 h — o vencedor de 2026 fez 5:49:28). Recalibrar se o motor mudar (tests/balance2026.test.js).
const PACE = {
  'strade-bianche': 1.31, 'milano-sanremo': 1.17, 'ronde-van-vlaanderen': 1.3, 'paris-roubaix': 1.29,
  'amstel-gold-race': 1.45, 'fleche-wallonne': 1.32, 'liege-bastogne-liege': 1.39, 'il-lombardia': 1.39,
  // Provas novas: valores iniciais, calibrados em tests/balance2026.test.js
  'cadel-evans-great-ocean-road': 1.3, 'omloop-het-nieuwsblad': 1.3, 'tour-of-bruges': 1.25, 'e3-saxo-classic': 1.35,
  'gent-wevelgem': 1.3, 'dwars-door-vlaanderen': 1.3, 'eschborn-frankfurt': 1.38, 'copenhagen-sprint': 1.25,
  'san-sebastian': 1.35, 'cyclassics-hamburg': 1.2, 'bretagne-classic': 1.3, 'gp-quebec': 1.3, 'gp-montreal': 1.38,
};

export function make({ id, name, officialKm, source, filler, finalKm, features, moments, landmarks, fonte, estimatedFields = [], pace, extra = {} }) {
  const segments = fromFeatures({ officialKm, filler, finalKm, features });
  // `fonte`: 'oficial' (organizador/UCI) ou 'secundária'; `estimatedFields`: elementos cujo comprimento, declive ou posição não existem em nenhuma fonte lida.
  return buildCourse(name, segments, { id, officialKm, pace: pace ?? PACE[id], source, estimate: true, fonte, estimatedFields, moments, landmarks, ...extra });
}

export const P = (start, len) => ({ type: 'pave', start, len });
export const S = (name, start, len, gradient) => ({ type: 'subida', name, start, len, gradient });
export const Sf = (name, end, len, gradient) => ({ type: 'subida', name, end, len, gradient });

const stradeBianche = make({
  id: 'strade-bianche',
  name: 'Strade Bianche',
  officialKm: 203,
  fonte: 'oficial',
  estimatedFields: [],
  source: [
    'https://www.strade-bianche.it/wp-content/uploads/2026/03/6QaE99bVcxtfsf7fYK61_070326-095046.pdf',
    'https://www.strade-bianche.it/en/percorso-uomini/',
  ],
  filler: [[Infinity, 'colinas']],
  finalKm: 1,
  // Guia técnico oficial (20.ª edição): 14 setores de terra (63,1 km) com km de início e comprimento; subida asfaltada de Montalcino
  // (4 km a 5 %); final em Via Esterna di Fontebranda (até 9 %) e Via Santa Caterina (picos de 16 %).
  features: [
    P(10.5, 2.4), P(16.5, 3.5), P(26.1, 4.4), P(41.7, 0.4), Sf('Montalcino', 55.2, 4, 5),
    P(64.8, 11.9), P(77.7, 8), P(100.7, 9.4), P(119.1, 11.5), P(149.4, 0.6),
    P(153.8, 2.4), P(161.2, 1.1), P(163.4, 0.7), P(177.2, 3.3), P(183.9, 2.4), P(190.2, 1.1),
    S('Fontebranda e Santa Caterina', 201, 1.5, 10),
  ],
  moments: [
    { km: 188, text: 'O último sector de terra (Le Tolfe, rampa a 18 %) começa daqui a 2 km' },
    { km: 199, text: 'A subida de Fontebranda e Santa Caterina (picos de 16 %) começa daqui a 2 km' },
  ],
  landmarks: [
    { name: 'Le Tolfe (último sector)', km: 190.7, type: 'pave' },
    { name: 'Santa Caterina', km: 201.5, type: 'subida' },
  ],
});

const milanoSanremo = make({
  id: 'milano-sanremo',
  name: 'Milano-Sanremo',
  officialKm: 298,
  fonte: 'oficial',
  estimatedFields: ['Turchino', 'Capo Mele', 'Capo Cervo', 'Capo Berta', 'Cipressa (posição)'],
  source: [
    'https://www.cyclingnews.com/pro-cycling/racing/milan-san-remo-2026-route',
    'https://www.milanosanremo.it/en/news/milano-sanremo-2026-the-route-for-the-117th-edition-has-been-revealed/',
    'https://www.cyclingstage.com/milan-san-remo-2026/route-msr-2026/',
  ],
  filler: [[Infinity, 'plano']],
  // Só o Poggio (cume a 5,6 km da meta, começa a 9 km) e a Cipressa (5,6 km a 4,1 %, cume a ~22 km) têm posição nas fontes;
  // Turchino e Capi são estimados (Berta "pouco menos de 40 km" da meta).
  features: [
    S('Turchino', 139, 2, 5),
    { type: 'descida', start: 141, len: 12, gradient: -3 },
    S('Capo Mele', 249, 2, 5),
    S('Capo Cervo', 253, 1, 3),
    S('Capo Berta', 257, 2, 6),
    S('Cipressa', 271, 5.6, 4.1),
    { type: 'descida', start: 277, len: 4, gradient: -5 },
    S('Poggio', 289, 3.7, 4),
    { type: 'descida', start: 293, len: 3, gradient: -6 },
  ],
  moments: [{ km: 287, text: 'O Poggio começa daqui a 2 km (3,7 km a 4 %, rampas a 8 %); a meta fica a 9 km' }],
  landmarks: [
    { name: 'Turchino', km: 140, type: 'subida' },
    { name: 'Capo Berta', km: 258, type: 'subida' },
    { name: 'Cipressa', km: 274, type: 'subida' },
    { name: 'Poggio', km: 298 - 5.6, type: 'subida' },
  ],
});

const flandres = make({
  id: 'ronde-van-vlaanderen',
  name: 'Volta à Flandres',
  fonte: 'secundária',
  estimatedFields: [],
  officialKm: 271, // as fontes dão 270–278,2; os pontos de controlo do organizador batem com 271
  source: [
    'https://www.cyclingstage.com/tour-of-flanders-2026/route-rvv-2026/',
    'https://www.cyclingstage.com/images/tour-of-flanders/2026/hills-cobbles.htm',
    'https://www.rondevanvlaanderen.be/en/news/all-information-about-the-route-and-teams-for-tour-of-flanders-2026',
  ],
  filler: [[100, 'plano'], [Infinity, 'colinas']],
  // Posições (início) da tabela da Cyclingstage. Os 16 "hellingen" são `subida`; os sectores de pavé planos são `pave`.
  features: [
    P(102.4, 1.3), P(103.9, 1.5),
    S('Oude Kwaremont', 135, 2.2, 4), S('Eikenberg', 150.9, 1.2, 5), P(152.4, 0.7), S('Wolvenberg', 155, 0.65, 8),
    P(158.6, 1.4), P(161.6, 0.8), S('Molenberg', 167.5, 0.5, 7), S('Marlboroughstraat', 171.5, 2, 3),
    S('Berendries', 175.5, 0.9, 7), S('Valkenberg', 184.1, 0.5, 8), S('Berg Ten Houte', 196.6, 1.1, 6),
    S('Hotond', 206.1, 2.7, 4), S('Oude Kwaremont (2.ª)', 215.9, 2.2, 4), S('Paterberg', 219.4, 0.4, 13),
    S('Koppenberg', 225.7, 0.6, 12), P(229.8, 2.4), S('Taaienberg', 234.2, 0.5, 7),
    S('Oude Kruisberg', 244.5, 2.7, 4), S('Oude Kwaremont (3.ª)', 254.3, 2.2, 4), S('Paterberg (2.ª)', 257.8, 0.4, 13),
  ],
  moments: [
    { km: 214, text: 'O Oude Kwaremont e o Paterberg começam daqui a 2 km (1.ª passagem)' },
    { km: 252, text: 'O último Oude Kwaremont começa daqui a 2 km; o Paterberg vem logo a seguir' },
  ],
  landmarks: [
    { name: 'Oude Kwaremont (1.ª)', km: 136, type: 'subida' },
    { name: 'Koppenberg', km: 226, type: 'subida' },
    { name: 'Oude Kwaremont (final)', km: 255, type: 'subida' },
    { name: 'Paterberg (final)', km: 258, type: 'subida' },
  ],
});

// Sectores de pavé: [km de início, comprimento em km] (roteiro oficial paris-roubaix.fr; 31 linhas, o último cai nos 2 km finais).
const ROUBAIX_SECTORS = [
  [95.8, 2.174], [102.3, 1.767], [104.9, 3.715], [111.1, 3.033], [114.9, 0.843], [123.7, 0.863], [130.5, 1.209], [134.9, 1.577],
  [137.5, 2.481], [140.7, 1.563], [153.6, 2.5], [163.0, 2.331], [169.1, 1.636], [175.9, 3.68], [183.3, 2.459], [186.8, 2.38],
  [193.2, 1.314], [198.2, 1.732], [204.3, 2.656], [209.7, 2.998], [215.7, 0.652], [219.1, 1.384], [224.5, 0.216], [225.1, 0.565],
  [231.5, 1.279], [234.0, 1.106], [238.4, 1.79], [241.2, 2.109], [243.5, 1.081], [250.2, 1.393], [256.9, 0.263],
];
const parisRoubaix = make({
  id: 'paris-roubaix',
  name: 'Paris-Roubaix',
  officialKm: 258.3,
  fonte: 'oficial',
  estimatedFields: [],
  source: [
    'https://www.paris-roubaix.fr/en/stage-1',
    'https://bikeraceinfo.com/classics/paris-roubaix/pr2026.html',
    'https://www.cyclingstage.com/paris-roubaix-2026/route-pr-2026/',
    'https://www.cyclingnews.com/pro-cycling/races/paris-roubaix-2026-route-unveiled-with-changes-that-could-accelerate-the-racing',
  ],
  filler: [[Infinity, 'plano']],
  features: ROUBAIX_SECTORS.map(([start, len]) => P(start, len)),
  moments: [
    { km: 161, text: 'A Trouée d\'Arenberg (2,3 km, 5 estrelas) começa daqui a 2 km' },
    { km: 208, text: 'Mons-en-Pévèle (3 km, 5 estrelas) começa daqui a 2 km' },
    { km: 239, text: 'O Carrefour de l\'Arbre (2,1 km, 5 estrelas) começa daqui a 2 km; faltam 17 km' },
  ],
  landmarks: [
    { name: 'Trouée d\'Arenberg', km: 163, type: 'pave' },
    { name: 'Mons-en-Pévèle', km: 209.7, type: 'pave' },
    { name: 'Carrefour de l\'Arbre', km: 241.2, type: 'pave' },
  ],
});

const amstel = make({
  id: 'amstel-gold-race',
  name: 'Amstel Gold Race',
  officialKm: 257.2,
  fonte: 'oficial',
  estimatedFields: [],
  finalKm: 1,
  source: [
    'https://www.amstelgoldrace.nl/nl/files/0b5df051-284e-11f1-9f83-0050569301fd/1774445108',
    'https://www.amstelgoldrace.nl/en/race/elite-men/news/discover-the-course-and-teams-for-amstel-gold-race-2026',
  ],
  filler: [[Infinity, 'colinas']],
  // Roteiro oficial "Roadmap Men Elite 19.04.2026": [km do cume desde a partida, comprimento km, declive médio %] das 33 subidas.
  features: [
    [13.2, 0.3, 7.1], [49.6, 2.6, 3.3], [51.4, 0.9, 3.8], [56.6, 0.3, 7.1], [67.2, 0.25, 3.3], [86.9, 1.1, 3.3], [90.5, 1.5, 5.1],
    [103.0, 2.5, 4.3], [110.7, 3.8, 3.9], [121.3, 3.3, 4.2], [124.5, 0.8, 6.1], [128.7, 1.3, 5.5], [137.1, 2.6, 4.3], [145.2, 0.4, 10.7],
    [149.4, 1.1, 4.0], [152.7, 2.2, 4.2], [155.5, 1.0, 5.9], [160.2, 0.5, 8.3], [169.3, 1.8, 4.0], [172.8, 0.9, 7.0], [177.4, 0.9, 6.3],
    [184.7, 1.8, 3.6], [187.9, 0.9, 4.8], [203.7, 1.5, 5.1], [210.4, 0.9, 5.6], [215.0, 0.7, 7.9], [217.2, 0.9, 8.9], [221.8, 1.7, 3.8],
    [225.9, 1.3, 6.2], [235.6, 0.9, 7.0], [240.2, 0.9, 6.3], [247.0, 0.9, 4.8], [255.5, 0.9, 7.0],
  ].map(([end, len, gradient]) => ({ type: 'subida', end, len, gradient })),
  moments: [
    { km: 232, text: 'A 2.ª passagem pelo Cauberg começa daqui a 2 km (0,9 km a 7 %); faltam ~22 km' },
    { km: 252, text: 'O Cauberg final começa daqui a 2 km; a meta fica 1,7 km depois do cume' },
  ],
  landmarks: [
    { name: 'Cauberg (2.ª)', km: 235.6, type: 'subida' },
    { name: 'Cauberg final', km: 255.5, type: 'subida' },
  ],
});

const flecheWallonne = make({
  id: 'fleche-wallonne',
  name: 'La Flèche Wallonne',
  officialKm: 200,
  fonte: 'oficial',
  estimatedFields: [],
  source: [
    'https://www.la-fleche-wallonne.be/en/stage-1',
    'https://www.cyclingstage.com/la-fleche-wallonne-2026/route-lfw-2026/',
    'https://www.cyclingstage.com/images/la-fleche-wallonne/2026/hills.htm',
  ],
  filler: [[Infinity, 'colinas']],
  finalKm: 1,
  // km do cume da tabela da Cyclingstage; a meta fica no cume do Mur de Huy (modelado como subida + 1 km final).
  features: [
    Sf('Côte de Trasenster', 31.4, 3.3, 8.4), Sf('Côte des Forges', 40.0, 1.3, 7.8),
    Sf('Côte d\'Ereffe', 107.2, 2.1, 5), Sf('Côte de Cherave', 120.0, 1.5, 8.1), Sf('Mur de Huy', 125.6, 1.3, 9.6),
    Sf('Côte d\'Ereffe (2.ª)', 144.4, 2.1, 5), Sf('Côte de Cherave (2.ª)', 157.2, 1.5, 8.1), Sf('Mur de Huy (2.ª)', 162.8, 1.3, 9.6),
    Sf('Côte d\'Ereffe (3.ª)', 181.6, 2.1, 5), Sf('Côte de Cherave (3.ª)', 194.4, 1.5, 8.1),
    S('Mur de Huy (meta)', 197, 2, 10),  // última passagem: 10 % (oficial)
  ],
  moments: [
    { km: 191, text: 'A última Côte de Cherave começa daqui a 2 km (1,5 km a 8,1 %)' },
    { km: 195, text: 'O Mur de Huy começa daqui a 2 km (1,3 km a 9,6 %, rampa a 17 %); a meta é no cume' },
  ],
  landmarks: [
    { name: 'Mur de Huy (1.ª)', km: 125, type: 'subida' },
    { name: 'Mur de Huy (meta)', km: 198, type: 'subida' },
  ],
});

const liege = make({
  id: 'liege-bastogne-liege',
  name: 'Liège-Bastogne-Liège',
  officialKm: 259.5,
  fonte: 'oficial',
  estimatedFields: [],
  source: [
    'https://www.liege-bastogne-liege.be/en/stage-1',
    'https://www.cyclingnews.com/pro-cycling/races/liege-bastogne-liege-2026-route',
  ],
  filler: [[Infinity, 'colinas']],
  // Roteiro oficial: km, comprimento e declive médio das 11 subidas (Saint-Roch a Roche-aux-Faucons).
  features: [
    S('Côte de Saint-Roch', 83.7, 1, 11.2), S('Col de Haussire', 132.4, 3.9, 6.8), S('Côte de Wanne', 171.2, 3.6, 5.1),
    S('Côte de Stockeu', 177.7, 1.1, 12.5), S('Côte de Haute-Levée', 181.9, 2.2, 7.5), S('Col du Rosier', 196.2, 4.4, 5.9),
    S('Col du Maquisard', 208.7, 2.4, 5.7), S('Côte de Desnié', 212.8, 1.6, 8.1),
    Sf('Côte de la Redoute', 225.5, 1.6, 9.4), S('Côte des Forges', 236.2, 1.3, 7.8),
    Sf('Côte de la Roche-aux-Faucons', 246.1, 1.3, 11),
    { type: 'descida', start: 255, len: 3, gradient: -6 },
  ],
  moments: [
    { km: 222, text: 'A Côte de la Redoute começa daqui a 2 km (1,6 km a 9,4 %)' },
    { km: 243, text: 'A Roche-aux-Faucons começa daqui a 2 km (1,3 km a 11 %); a meta fica a 13 km' },
  ],
  landmarks: [
    { name: 'Redoute', km: 225.5, type: 'subida' },
    { name: 'Roche-aux-Faucons', km: 246.1, type: 'subida' },
  ],
});

const lombardia = make({
  id: 'il-lombardia',
  name: 'Il Lombardia',
  officialKm: 239,
  fonte: 'oficial',
  estimatedFields: ['Colle dei Pasta (comprimento e declive)', 'Colle di Berbenno (comprimento e declive)'],
  source: [
    'https://static2.ilombardia.it/wp-content/uploads/2026/10/U2tQmxgKBG7ULR8gKDj9_021026-074254.pdf',
    'https://www.ilombardia.it/en/percorso',
  ],
  filler: [[Infinity, 'colinas']],
  finalKm: 1,
  // Guia técnico oficial: km do cume e perfil (comprimento, declive médio) de 6 subidas; Colle dei Pasta e Berbenno sem perfil
  // oficial (valores genéricos, marcados). A descida final de ~5 km depois da 2.ª San Fermo.
  features: [
    Sf('Colle dei Pasta / Bocche del Gavarno', 14.2, 3.1, 5), Sf('Selvino', 31.9, 10.1, 5.9), Sf('Colle di Berbenno', 65.7, 4.5, 6),
    Sf('Valpiana', 85.5, 10.1, 6.2), Sf('Giovenzana', 136.1, 3.6, 9.2), Sf('Madonna del Ghisallo', 178.4, 8.6, 6.2),
    Sf('San Fermo della Battaglia', 211.9, 2.7, 7.2), Sf('Civiglio', 222.3, 4.2, 9.7), Sf('San Fermo (2.ª)', 233.8, 2.7, 7.2),
    { type: 'descida', start: 234, len: 4, gradient: -5 },
  ],
  moments: [
    { km: 168, text: 'A Madonna del Ghisallo começa daqui a 2 km (8,6 km a 6,2 %)' },
    { km: 216, text: 'O Civiglio começa daqui a 2 km (4,2 km a 9,7 %); depois, a 2.ª San Fermo' },
    { km: 229, text: 'A 2.ª subida a San Fermo começa daqui a 2 km; a meta fica a ~5 km do cume' },
  ],
  landmarks: [
    { name: 'Selvino', km: 28, type: 'subida' },
    { name: 'Madonna del Ghisallo', km: 175, type: 'subida' },
    { name: 'Civiglio', km: 220, type: 'subida' },
    { name: 'San Fermo (2.ª)', km: 233, type: 'subida' },
  ],
});


// ---------------------------------------------------------------------------------------------------------------------
// Provas novas (21 provas de um dia do WorldTour 2026). Dados e fontes: docs/superpowers/specs/2026-12-26-percursos-2026-fontes.md.
// Onde nenhuma fonte lida tem o comprimento/declive/posição de um elemento, usa-se um valor genérico e o elemento fica em
// `estimatedFields` (substitui-se quando houver fonte).
// ---------------------------------------------------------------------------------------------------------------------
const GEN_CLIMB = { len: 0.8, gradient: 6 }; // subida curta genérica (estimativa de jogo)
const GEN_PAVE = 1; // setor de pavé genérico, km (estimativa de jogo)
// Comprimento e declive de subidas flamengas conhecidas da tabela (secundária) da Volta à Flandres, reutilizados quando a mesma colina aparece noutra prova.
const HILL = {
  Eikenberg: [1.2, 5.2], Wolvenberg: [0.65, 7.9], Molenberg: [0.46, 7], Berendries: [0.94, 7], 'Berg Ten Houte': [1.1, 6],
  Hotond: [2.7, 4], 'Oude Kwaremont': [2.2, 4], Paterberg: [0.36, 12.9], Taaienberg: [0.53, 6.6], 'E3 Col': [1.2, 6],
};
const hill = (name, start) => {
  const k = name.replace(/ \(.*\)$/, '');
  const [len, gradient] = HILL[k] ?? [GEN_CLIMB.len, GEN_CLIMB.gradient];
  return S(name, start, len, gradient);
};
const lapped = (laps, lapKm, perLap) => Array.from({ length: laps }, (_, i) => perLap(i * lapKm, i + 1)).flat();

const greatOceanRoad = make({
  id: 'cadel-evans-great-ocean-road',
  name: 'Cadel Evans Great Ocean Road Race',
  officialKm: 186, // recap oficial: 186,1 km (as legendas de fotos oficiais dizem 182,3 km: conflito, prevalece o resumo)
  fonte: 'secundária',
  estimatedFields: ['Challambra (posições nas 4 passagens)', 'trajeto antes dos circuitos'],
  source: [
    'https://cadelevansgreatoceanroadrace.com.au/news-media/news/2026-recap/',
    'https://www.cyclingnews.com/pro-cycling/races/cadel-evans-great-ocean-road-race-2026',
  ],
  filler: [[Infinity, 'colinas']],
  // Geelong → Geelong; circuitos finais de 21 km com 4 passagens por Challambra (1 km, 8,7 %, 87 m; página oficial do percurso de 2027).
  features: [96.6, 117.6, 138.6, 159.6].map((km, i) => S(`Challambra (${i + 1}.ª)`, km, 1, 8.7)),
  moments: [{ km: 157, text: 'A última subida a Challambra (1 km a 8,7 %) começa daqui a 2 km; depois, ~25 km até à meta em Geelong' }],
  landmarks: [{ name: 'Challambra (última)', km: 160, type: 'subida' }],
});

const omloop = make({
  id: 'omloop-het-nieuwsblad',
  name: 'Omloop Het Nieuwsblad',
  officialKm: 207,
  fonte: 'secundária',
  estimatedFields: ['comprimento dos 8 sectores de pavé', 'comprimento e declive das 12 subidas (exceto as da tabela da Flandres)'],
  source: [
    'https://www.omloophetnieuwsblad.be/en/news/tenbosse-and-parikeberg-in-finale-of-omloop-het-nieuwsblad',
    'https://www.cyclingnews.com/pro-cycling/racing/omloop-het-nieuwsblad-2026-route-gets-an-adjusted-finale-though-the-muur-and-bosberg-remain',
  ],
  filler: [[Infinity, 'colinas']],
  // Gent ('t Kuipke) → Ninove. Posições (km desde a partida) da Cyclingnews; a ordem das subidas finais é oficial.
  features: [
    ...[41.8, 58.2, 112.9, 129.9, 147.5, 153.8, 156.7, 167.1].map((km) => P(km, GEN_PAVE)),
    hill('Leberg', 61.2), hill('Eikenberg', 74.3), hill('Leberg (2.ª)', 132.9), hill('Eikenberg (2.ª)', 146.1), hill('Wolvenberg', 150.1),
    hill('Molenberg', 162.6), hill('Leberg (3.ª)', 170.1), hill('Berendries', 174.1), hill('Tenbosse', 181.6), hill('Parikeberg', 184.9),
    hill('Muur-Kapelmuur', 191.9), hill('Bosberg', 195.8),
  ],
  moments: [
    { km: 179, text: 'O Tenbosse e o Parikeberg começam daqui a 2 km; depois, Muur-Kapelmuur e Bosberg' },
    { km: 193, text: 'O Bosberg começa daqui a 2 km; a meta em Ninove fica a ~11 km' },
  ],
  landmarks: [{ name: 'Muur-Kapelmuur', km: 192, type: 'subida' }, { name: 'Bosberg', km: 196, type: 'subida' }],
});

const bruges = make({
  id: 'tour-of-bruges',
  name: 'Tour of Bruges',
  officialKm: 203, // Cyclingnews 202,9; outras fontes 201,5–202,5
  fonte: 'secundária',
  estimatedFields: ['posição e comprimento do pavé da Brieversweg'],
  source: ['https://www.cyclingnews.com/pro-cycling/racing/ronde-van-brugge-tour-of-bruges-2026-route'],
  filler: [[Infinity, 'plano']],
  // Prova plana em Bruges (duas voltas: sul por Torhout/Wingene/Beernem e norte ×3 por Damme/Koolkerke/Dudzele); sem subidas.
  features: [P(60, GEN_PAVE)],
  moments: [{ km: 196, text: 'Faltam ~7 km: final plano e reto na larga Gulden-Vlieslaan (sprint)' }],
  landmarks: [{ name: 'Brieversweg (pavé)', km: 60.5, type: 'pave' }],
});

const e3 = make({
  id: 'e3-saxo-classic',
  name: 'E3 Saxo Classic',
  officialKm: 208.8,
  fonte: 'secundária',
  estimatedFields: ['comprimento e declive das subidas (exceto E3 Col, Kwaremont, Paterberg, Taaienberg, Eikenberg da tabela da Flandres)', 'sectores de pavé (não encontrados)'],
  source: ['https://www.cyclingnews.com/pro-cycling/racing/e3-saxo-classic-2026-route-adds-new-ascent-of-oude-kwaremont-and-extra-climbing/'],
  filler: [[30, 'plano'], [Infinity, 'colinas']],
  // Harelbeke → Harelbeke. Posições (km desde a partida) da Cyclingnews (baseadas em media belgas e no organizador).
  features: [
    hill('Katteberg', 31.5), hill('La Houppe', 75.7), hill('Berg ten Stene', 84.9), hill('Oude Kruisberg', 107.4), hill('E3 Col', 113.4),
    hill('Oude Kwaremont', 121.3), hill('Hotondberg', 125.7), hill('Kortekeer', 132.8), hill('Taaienberg', 137.6), hill('Boigneberg', 143.8),
    hill('Eikenberg', 148.2), hill('Kapelberg', 162.1), hill('Paterberg', 166.2), hill('Oude Kwaremont (2.ª)', 169), hill('E3 Col (2.ª)', 176.8),
    hill('Tiegemberg', 188.5),
  ],
  moments: [
    { km: 167, text: 'O Oude Kwaremont (2.ª passagem) começa daqui a 2 km; faltam ~40 km' },
    { km: 186, text: 'O Tiegemberg, a última subida, começa daqui a 2 km; a meta fica a ~20 km' },
  ],
  landmarks: [{ name: 'Paterberg', km: 166.5, type: 'subida' }, { name: 'Tiegemberg', km: 189, type: 'subida' }],
});

const gentWevelgem = make({
  id: 'gent-wevelgem',
  name: 'Gent-Wevelgem',
  officialKm: 241, // Cyclingnews 240,8; parte de Middelkerke e termina em Wevelgem
  fonte: 'secundária',
  estimatedFields: ['comprimento e declive das subidas do Kemmelberg e arredores', 'sectores de terra (Plugstreets) não modelados: sem km nem comprimento'],
  source: [
    'https://www.cyclingnews.com/pro-cycling/racing/gent-wevelgem-2026-route',
    'https://www.flandersclassics.be/en/news/will-lorena-wiebes-and-mads-pedersen-break-the-record',
  ],
  filler: [[135, 'plano'], [Infinity, 'colinas']],
  features: [
    S('Scherpenberg', 135, 0.6, 9), S('Baneberg', 143.8, 0.6, 8), S('Monteberg', 149.7, 0.5, 8), S('Kemmelberg (Belvedere)', 151.5, 0.5, 10),
    S('Monteberg (2.ª)', 182, 0.5, 8), S('Kemmelberg (Belvedere, 2.ª)', 183.8, 0.5, 10), S('Scherpenberg (2.ª)', 191.3, 0.6, 9),
    S('Baneberg (2.ª)', 200.1, 0.6, 8), S('Kemmelberg (Ossuaire)', 205.3, 0.6, 10),
  ],
  moments: [{ km: 203, text: 'O Kemmelberg (Ossuaire), a última subida marcada, começa daqui a 2 km; a meta fica a ~35 km' }],
  landmarks: [{ name: 'Kemmelberg (Ossuaire)', km: 205.5, type: 'subida' }],
});

const dwars = make({
  id: 'dwars-door-vlaanderen',
  name: 'Dwars door Vlaanderen',
  officialKm: 185,
  fonte: 'secundária',
  estimatedFields: ['comprimento dos 7 sectores de pavé', 'comprimento e declive das subidas (exceto Onderbossenaarstraat 1,4 km e as da tabela da Flandres)'],
  source: [
    'https://www.ddvl.eu/en/news/hellestraat-and-onderbossenarestraat-new-climbs-in-dwars-door-vlaanderen-2026',
    'https://www.cyclingnews.com/pro-cycling/racing/dwars-door-vlaanderen-2026-route',
  ],
  filler: [[Infinity, 'colinas']],
  // Roeselare → Waregem; km desde a partida (Cyclingnews). A Onderbossenaarstraat tem 1,4 km (rampas a 10 % na parte baixa).
  features: [
    hill('Hellestraat', 47.7), hill('Volkegemberg', 65.7), P(65.8, GEN_PAVE), hill('Berg Ten Houte', 76), hill('Knokteberg-Trieu', 93), hill('Hotond', 96.7),
    P(103.2, GEN_PAVE), S('Onderbossenaarstraat', 106.9, 1.4, 6), hill('Berg Ten Houte (2.ª)', 113), hill('Knokteberg-Trieu (2.ª)', 129.9),
    hill('Hotond (2.ª)', 133.6), P(140.1, GEN_PAVE), hill('Eikenberg', 145.5), P(154.5, GEN_PAVE), P(157.7, GEN_PAVE), hill('Nokereberg', 162.8),
    P(165.5, GEN_PAVE), hill('Nokereberg (2.ª)', 175.4), P(178.3, GEN_PAVE),
  ],
  moments: [{ km: 160, text: 'Começa o circuito final: Nokereberg e Herlegemstraat duas vezes; faltam ~25 km' }],
  landmarks: [{ name: 'Onderbossenaarstraat', km: 107, type: 'subida' }, { name: 'Nokereberg (final)', km: 175.6, type: 'subida' }],
});

const eschborn = make({
  id: 'eschborn-frankfurt',
  name: 'Eschborn-Frankfurt',
  officialKm: 211.4, // cabeçalho da página oficial; o texto diz "210 km"
  fonte: 'oficial',
  estimatedFields: ['final em Frankfurt (os ~32 km depois da última subida)'],
  source: ['https://www.eschborn-frankfurt.de/en/stage-1', 'https://www.eschborn-frankfurt.de/en/pro-race/route'],
  filler: [[180, 'colinas'], [Infinity, 'plano']],
  features: [
    S('Sandplacken', 39.3, 8, 4.6), S('Burgweg', 48.2, 0.5, 11), S('Feldberg', 52.5, 3.5, 7.7), S('Burgweg (2.ª)', 64.4, 0.5, 11),
    S('Mammolshain', 102.4, 2.3, 8.3), S('Feldberg (2.ª)', 112.3, 7.6, 6.5), S('Burgweg (3.ª)', 124.2, 0.5, 11),
    S('Mammolshain (2.ª)', 162.2, 2.3, 8.3), S('Mammolshain (3.ª)', 176.9, 2.3, 8.3),
  ],
  moments: [{ km: 175, text: 'A última subida a Mammolshain (2,3 km a 8,3 %) começa daqui a 2 km; depois, ~32 km até à meta em Frankfurt' }],
  landmarks: [{ name: 'Feldberg', km: 113, type: 'subida' }, { name: 'Mammolshain (última)', km: 177.5, type: 'subida' }],
});

const copenhagen = make({
  id: 'copenhagen-sprint',
  name: 'Copenhagen Sprint',
  officialKm: 228.2,
  fonte: 'oficial',
  estimatedFields: [],
  source: ['https://copenhagensprint.com/en/route/', 'https://copenhagensprint.com/wp-content/uploads/2026/06/Technical-guide_2026_web_090626.pdf'],
  filler: [[Infinity, 'plano']],
  // Roskilde → Copenhaga, totalmente plana (7–61 m); entra no circuito de 10,3 km ao km 170,6 (5 voltas).
  features: [],
  moments: [{ km: 168, text: 'Entra no circuito final de 10,3 km (5 voltas) daqui a 2 km; faltam ~57 km' }],
  landmarks: [{ name: 'Entrada no circuito final', km: 170.6, type: 'plano' }],
});

const sanSebastian = make({
  id: 'san-sebastian',
  name: 'Donostia San Sebastián Klasikoa',
  officialKm: 221.1,
  fonte: 'oficial',
  estimatedFields: [],
  source: ['https://klasikoa.eus/en/stages/route-2026/', 'https://klasikoa.eus/wp-content/uploads/2026/07/00_DSSK_PERFIL-scaled.jpg'],
  filler: [[Infinity, 'colinas']],
  // Perfil e rutómetro oficiais: km do cume, comprimento e declive médio das 7 subidas.
  features: [
    Sf('Kalbario', 55.9, 2.2, 8), Sf('Azkarate', 70.3, 4.2, 7.3), Sf('Urraki', 90.8, 8.6, 6.9), Sf('Alkiza', 111.5, 4.4, 6.2),
    Sf('Jaizkibel', 158.7, 7.9, 5.6), Sf('Erlaitz', 178.4, 3.8, 10.6), Sf('Murgil', 213, 2.1, 10.1),
    { type: 'descida', start: 213, len: 5, gradient: -6 },
  ],
  moments: [
    { km: 172, text: 'O Erlaitz (3,8 km a 10,6 %) começa daqui a 2 km; faltam ~47 km' },
    { km: 208, text: 'O Murgil (2,1 km a 10,1 %) começa daqui a 2 km; o cume fica a ~8 km da meta' },
  ],
  landmarks: [{ name: 'Erlaitz', km: 176, type: 'subida' }, { name: 'Murgil', km: 212, type: 'subida' }],
});

const cyclassics = make({
  id: 'cyclassics-hamburg',
  name: 'ADAC Cyclassics Hamburg',
  officialKm: 205.3,
  fonte: 'oficial',
  estimatedFields: [],
  source: ['https://storage-aso.lequipe.fr/ASO/cycling_bem/roadbook-elite-2026-final-es.pdf', 'https://www.cyclassics-hamburg.de/de/etappe-1'],
  filler: [[Infinity, 'plano']],
  // Buxtehude → Mönckebergstraße; o "Waseberg" (0,7 km a 10 % no roadbook; "até 16 %" noutra página oficial) passa-se 5 vezes.
  features: [89.6, 128.5, 139.6, 178.6, 189.8].map((km, i) => S(`Waseberg (${i + 1}.ª)`, km, 0.7, 10)),
  moments: [{ km: 188, text: 'A última subida ao Waseberg (0,7 km a 10 %) começa daqui a 2 km; a meta fica a ~15 km' }],
  landmarks: [{ name: 'Waseberg (última)', km: 190, type: 'subida' }],
});

const bretagne = make({
  id: 'bretagne-classic',
  name: 'Bretagne Classic Ouest-France',
  officialKm: 228.3,
  fonte: 'oficial',
  estimatedFields: ['declive de Bon Repos, Marta e Ty Marrec (5 % é de fonte secundária)', 'Ty Marrec 3.ª passagem (posição inferida: +16 km)'],
  source: [
    'https://www.pco.bzh/4-jours-cic-plouay/grand-prix-bretagne-classic.php',
    'https://www.pco.bzh/medias/2026/Bretagne-Classic-Horaires.pdf',
    'https://www.pco.bzh/medias/2026/Bretagne-Classic-Profil.pdf',
  ],
  filler: [[Infinity, 'colinas']],
  // Plouay → Plouay: 180 km em linha e 3 voltas de ~16 km; subidas do roadbook oficial (início → cume).
  features: [
    Sf('Côte de Bon Repos', 49.2, 1.3, 5), Sf('Côte de Marta', 165.1, 1.5, 5),
    Sf('Côte de Ty Marrec', 174.0, 1.4, 5), Sf('Côte de Ty Marrec (2.ª)', 190.1, 1.4, 5), Sf('Côte de Ty Marrec (3.ª)', 206.1, 1.4, 5),
  ],
  moments: [{ km: 202, text: 'A última Côte de Ty Marrec (1,4 km, ~5 %) começa daqui a 2 km; a meta em Plouay fica a ~22 km' }],
  landmarks: [{ name: 'Côte de Marta', km: 164.5, type: 'subida' }, { name: 'Côte de Ty Marrec (última)', km: 205.5, type: 'subida' }],
});

const gpQuebec = make({
  id: 'gp-quebec',
  name: 'GP Cycliste de Québec',
  officialKm: 206,
  fonte: 'oficial',
  estimatedFields: [],
  finalKm: 1,
  source: ['https://gpcqm.ca/wp-content/uploads/2026/06/25151209/GPCQM-QCAng.pdf', 'https://gpcqm.ca/en/gp-quebec/'],
  filler: [[Infinity, 'plano']],
  // 20 voltas de 10,3 km; por volta: Côte de la Montagne ao km 8 (600 m a 9 %) e subida de Saint-Louis ao km 9 (1 km a 3 %) até à meta.
  features: lapped(20, 10.3, (o, n) => [S(`Côte de la Montagne (${n}.ª)`, o + 8, 0.6, 9), S(`Rue Saint-Louis (${n}.ª)`, o + 9, 1, 3)]),
  moments: [{ km: 202, text: 'Última volta: a Côte de la Montagne (600 m a 9 %) começa daqui a 2 km; depois, a subida até à meta' }],
  landmarks: [{ name: 'Côte de la Montagne (última)', km: 204, type: 'subida' }],
});

const gpMontreal = make({
  id: 'gp-montreal',
  name: 'GP Cycliste de Montréal',
  officialKm: 214.4,
  fonte: 'oficial',
  estimatedFields: [],
  finalKm: 1,
  source: ['https://gpcqm.ca/wp-content/uploads/2026/06/25151206/GPCQM-MTLAng.pdf', 'https://gpcqm.ca/en/grand-prix-cycliste-montreal/'],
  filler: [[Infinity, 'plano']],
  // 16 voltas de 13,4 km; por volta (cumes): Camillien-Houde 1,8 km a 8 % (km 2,2), Polytechnique 780 m a 6 % (km 6,6),
  // Pagnuelo 534 m a 7,5 % (km 9,6) e Avenue du Parc 600 m a 4 % até à meta (km 13,4).
  features: lapped(16, 13.4, (o, n) => [
    Sf(`Voie Camillien-Houde (${n}.ª)`, o + 2.2, 1.8, 8), Sf(`Chemin de Polytechnique (${n}.ª)`, o + 6.6, 0.78, 6),
    Sf(`Avenue Pagnuelo (${n}.ª)`, o + 9.6, 0.534, 7.5), Sf(`Avenue du Parc (${n}.ª)`, o + 13.4, 0.6, 4),
  ]),
  moments: [{ km: 199, text: 'Última volta: a Voie Camillien-Houde (1,8 km a 8 %) começa daqui a 2 km; faltam ~13 km' }],
  landmarks: [{ name: 'Camillien-Houde (última)', km: 202, type: 'subida' }],
});

export const COURSES2026 = [
  greatOceanRoad, omloop, stradeBianche, milanoSanremo, bruges, e3, gentWevelgem, dwars, flandres, parisRoubaix, amstel, flecheWallonne,
  liege, eschborn, copenhagen, sanSebastian, cyclassics, bretagne, gpQuebec, gpMontreal, lombardia,
];

export function courseById(id) {
  return COURSES2026.find((c) => c.id === id);
}
