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
      s.gradient = pay > 0 ? -Math.round((pay / s.km) * 10) / 10 : 0;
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
};

function make({ id, name, officialKm, source, filler, finalKm, features, moments, landmarks }) {
  const segments = fromFeatures({ officialKm, filler, finalKm, features });
  return buildCourse(name, segments, { id, officialKm, pace: PACE[id], source, estimate: true, moments, landmarks });
}

const P = (start, len) => ({ type: 'pave', start, len });
const S = (name, start, len, gradient) => ({ type: 'subida', name, start, len, gradient });
const Sf = (name, end, len, gradient) => ({ type: 'subida', name, end, len, gradient });

const stradeBianche = make({
  id: 'strade-bianche',
  name: 'Strade Bianche',
  officialKm: 201,
  source: [
    'https://www.cyclingstage.com/strade-bianche-2026/route-sb-2026',
    'https://www.strade-bianche.it/en/news/the-calm-before-the-gravel-storm-here-the-route-of-the-2026-strade-bianche/',
  ],
  filler: [[Infinity, 'colinas']],
  finalKm: 1,
  // 14 sectores de terra (comprimentos da Cyclingstage, ~64 km); os km de início não vêm nas fontes: estimados pela ordem.
  features: [
    P(11, 2.4), P(19, 4.8), P(27, 4.4), P(33, 11.9),
    S('Montalcino', 46, 4, 5),
    P(57, 8), P(75, 9.5), P(96, 11.5), P(112, 0.6),
    P(125, 2.4), P(131, 1.1), P(150, 0.7), P(157, 3.3), P(175, 2.4), P(187, 1.1),
    S('Santa Caterina / Piazza del Campo', 198, 2, 8),
  ],
  moments: [
    { km: 185, text: 'O último sector de terra (Le Tolfe, rampa a 18 %) começa daqui a 2 km' },
    { km: 196, text: 'A subida de Santa Caterina até à Piazza del Campo começa daqui a 2 km' },
  ],
  landmarks: [
    { name: 'Le Tolfe (último sector)', km: 187.5, type: 'pave' },
    { name: 'Santa Caterina', km: 199, type: 'subida' },
  ],
});

const milanoSanremo = make({
  id: 'milano-sanremo',
  name: 'Milano-Sanremo',
  officialKm: 298,
  source: [
    'https://www.cyclingnews.com/pro-cycling/racing/milan-san-remo-2026-route',
    'https://www.milanosanremo.it/en/news/milano-sanremo-2026-route-schedule-and-tv-coverage/',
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
    S('Cipressa', 271, 6, 4),
    { type: 'descida', start: 277, len: 4, gradient: -5 },
    S('Poggio', 289, 4, 4),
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

// Sectores de pavé: [km de início, comprimento em km] (bikeraceinfo; 31 linhas, o último — o velódromo — cai nos 2 km finais).
const ROUBAIX_SECTORS = [
  [95.8, 2.2], [102.3, 1.8], [104.9, 3.7], [111.1, 3.0], [114.9, 0.8], [123.7, 0.8], [130.5, 1.2], [134.9, 1.6],
  [137.5, 2.5], [140.7, 1.6], [153.6, 2.5], [163.0, 2.3], [169.1, 1.6], [175.9, 3.7], [183.3, 2.4], [186.8, 2.4],
  [193.2, 1.4], [198.2, 1.7], [204.3, 2.7], [209.7, 3.0], [215.7, 0.7], [219.1, 1.4], [224.5, 0.2], [225.1, 0.5],
  [231.5, 1.3], [234.0, 1.1], [238.4, 1.8], [241.2, 2.1], [243.5, 1.1], [250.2, 1.4], [256.9, 0.3],
];
const parisRoubaix = make({
  id: 'paris-roubaix',
  name: 'Paris-Roubaix',
  officialKm: 258.3,
  source: [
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
  finalKm: 1,
  source: [
    'https://www.cyclingstage.com/amstel-gold-race-2026/route-agr-2026/',
    'https://www.cyclingstage.com/images/amstel-gold-race/2026/hills.htm',
  ],
  filler: [[Infinity, 'colinas']],
  // Tabela da Cyclingstage: km para a meta no cume; start = 257,2 − km para a meta − comprimento.
  features: [
    [244.0, 0.3, 7], [207.6, 2.6, 3], [205.8, 0.9, 4], [200.6, 0.3, 7], [190.0, 0.25, 3], [170.3, 1.1, 3], [166.7, 1.5, 5],
    [154.2, 2.5, 4], [146.5, 3.8, 4], [135.9, 3.3, 4], [132.7, 0.8, 6], [128.5, 1.3, 6], [120.1, 2.6, 4], [112.0, 0.4, 11],
    [107.8, 1.1, 4], [104.5, 2.2, 4], [101.7, 1.0, 6], [97.0, 0.5, 8], [87.9, 1.8, 4], [84.4, 0.9, 7], [79.8, 0.9, 6],
    [72.5, 1.8, 4], [69.3, 0.9, 5], [53.5, 1.5, 5], [46.8, 0.9, 6], [42.2, 0.7, 8], [40.0, 0.9, 9], [35.4, 1.7, 4],
    [31.1, 1.3, 6], [21.6, 0.9, 7], [17.0, 0.9, 6], [10.2, 0.9, 5], [1.7, 0.9, 7],
  ].map(([toGo, len, gradient]) => ({ type: 'subida', end: 257.2 - toGo, len, gradient })),
  moments: [
    { km: 232, text: 'A 2.ª passagem pelo Cauberg começa daqui a 2 km (0,9 km a 7 %); faltam ~22 km' },
    { km: 252, text: 'O Cauberg final começa daqui a 2 km; a meta fica 1,7 km depois do cume' },
  ],
  landmarks: [
    { name: 'Cauberg (2.ª)', km: 257.2 - 21.6, type: 'subida' },
    { name: 'Cauberg final', km: 257.2 - 1.7, type: 'subida' },
  ],
});

const flecheWallonne = make({
  id: 'fleche-wallonne',
  name: 'La Flèche Wallonne',
  officialKm: 200,
  source: [
    'https://www.cyclingstage.com/la-fleche-wallonne-2026/route-lfw-2026/',
    'https://www.cyclingstage.com/images/la-fleche-wallonne/2026/hills.htm',
  ],
  filler: [[Infinity, 'colinas']],
  finalKm: 1,
  // km do cume da tabela da Cyclingstage; a meta fica no cume do Mur de Huy (modelado como subida + 1 km final).
  features: [
    Sf('Côte de Trasenster', 31.4, 3.3, 8), Sf('Côte des Forges', 40.0, 1.3, 8),
    Sf('Côte d\'Ereffe', 107.2, 2.1, 5), Sf('Côte de Cherave', 120.0, 1.5, 8), Sf('Mur de Huy', 125.6, 1.3, 10),
    Sf('Côte d\'Ereffe (2.ª)', 144.4, 2.1, 5), Sf('Côte de Cherave (2.ª)', 157.2, 1.5, 8), Sf('Mur de Huy (2.ª)', 162.8, 1.3, 10),
    Sf('Côte d\'Ereffe (3.ª)', 181.6, 2.1, 5), Sf('Côte de Cherave (3.ª)', 194.4, 1.5, 8),
    S('Mur de Huy (meta)', 197, 2, 10),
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
  source: [
    'https://www.cyclingnews.com/pro-cycling/races/liege-bastogne-liege-2026-route',
    'https://www.cyclingstage.com/liege-bastogne-liege-2026/route-lbl-2026/',
    'https://www.cyclingstage.com/images/liege-bastogne-liege/2026/climbs.htm',
  ],
  filler: [[Infinity, 'colinas']],
  // Redoute e Roche-aux-Faucons: km do cume (Cyclingnews). Discrepâncias entre fontes: Redoute 1,6 km a 9,4 % (ambas); Maquisard e Desnié
  // variam entre fontes (usadas as da Cyclingnews).
  features: [
    S('Côte de Saint-Roch', 83.7, 1, 11), S('Col de Haussire', 132.4, 4, 7), S('Côte de Wanne', 171.2, 4, 5),
    S('Côte de Stockeu', 177.7, 1, 12), S('Côte de Haute-Levée', 181.9, 2, 7), S('Col du Rosier', 196.2, 4, 6),
    S('Col du Maquisard', 202.1, 2, 6), S('Côte de Desnié', 208.7, 2, 8),
    Sf('Côte de la Redoute', 225.5, 1.6, 9), S('Côte des Forges', 236.2, 1.3, 8),
    Sf('Côte de la Roche-aux-Faucons', 246.2, 1.3, 11),
    S('Boncelles', 246, 2, 4),
    { type: 'descida', start: 255, len: 3, gradient: -6 },
  ],
  moments: [
    { km: 222, text: 'A Côte de la Redoute começa daqui a 2 km (1,6 km a 9,4 %)' },
    { km: 243, text: 'A Roche-aux-Faucons começa daqui a 2 km (1,3 km a 11 %); a meta fica a 13 km' },
  ],
  landmarks: [
    { name: 'Redoute', km: 225.5, type: 'subida' },
    { name: 'Roche-aux-Faucons', km: 246.2, type: 'subida' },
  ],
});

const lombardia = make({
  id: 'il-lombardia',
  name: 'Il Lombardia',
  officialKm: 239,
  source: [
    'https://procyclinguk.com/il-lombardia-2026-route-guide-ghisallo-civiglio-and-double-san-fermo-finale/',
    'https://www.cyclingnews.com/pro-cycling/racing/il-lombardia-2026-route-to-include-double-ascent-of-crunch-san-fermo-della-battaglia-climb/',
    'https://www.ilombardia.it/en/percorso',
  ],
  filler: [[Infinity, 'colinas']],
  finalKm: 1,
  // Bergamo–Como. km do cume (procyclinguk/cyclingnews); a descida final de ~5 km depois da 2.ª San Fermo.
  features: [
    Sf('Bocche di Gavarno', 14.2, 3.1, 5), Sf('Selvino', 31.9, 10.1, 6), Sf('Colle di Berbenno', 65.7, 4.5, 6),
    Sf('Valpiana', 85.5, 10.1, 6), Sf('Giovenzana', 136.1, 3.6, 9), Sf('Madonna del Ghisallo', 178.4, 8.6, 6),
    Sf('San Fermo della Battaglia', 211.9, 2.7, 7), Sf('Civiglio', 222.3, 4.2, 10), Sf('San Fermo (2.ª)', 233.8, 2.7, 7),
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

export const COURSES2026 = [stradeBianche, milanoSanremo, flandres, parisRoubaix, amstel, flecheWallonne, liege, lombardia];

export function courseById(id) {
  return COURSES2026.find((c) => c.id === id);
}
