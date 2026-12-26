// Calendário anual: datas das provas, dias entre provas, ano civil e janelas de mercado. Puro, sem React.
// Fonte das datas: calendário UCI WorldTour masculino 2026 (Wikipedia + Domestique Cycling; GP Québec/Montréal confirmados nos PDFs
// do organizador). As épocas seguintes repetem o mesmo dia e mês no ano seguinte (simplificação de jogo).
export const RACE_DATES = {
  'cadel-evans-great-ocean-road': '2026-02-01',
  'omloop-het-nieuwsblad': '2026-02-28',
  'strade-bianche': '2026-03-07',
  'paris-nice': '2026-03-08', // 1.ª etapa; 8 etapas em dias seguidos
  'milano-sanremo': '2026-03-21',
  'tour-of-bruges': '2026-03-25',
  'e3-saxo-classic': '2026-03-27',
  'gent-wevelgem': '2026-03-29',
  'dwars-door-vlaanderen': '2026-04-01',
  'ronde-van-vlaanderen': '2026-04-05',
  'paris-roubaix': '2026-04-12',
  'amstel-gold-race': '2026-04-19',
  'fleche-wallonne': '2026-04-22',
  'liege-bastogne-liege': '2026-04-26',
  'eschborn-frankfurt': '2026-05-01',
  'copenhagen-sprint': '2026-06-14',
  'san-sebastian': '2026-08-01',
  'cyclassics-hamburg': '2026-08-16',
  'bretagne-classic': '2026-08-30',
  'gp-quebec': '2026-09-11',
  'gp-montreal': '2026-09-13',
  'il-lombardia': '2026-10-10',
};

// Calendário UCI WorldTour 2027 (as 21 provas de um dia), lido em uci.org/competition-hub/2027-uci-worldtour (separador Races & Results).
export const RACE_DATES_2027 = {
  'cadel-evans-great-ocean-road': '2027-01-31',
  'omloop-het-nieuwsblad': '2027-02-27',
  'strade-bianche': '2027-03-06',
  'paris-nice': '2027-03-07',
  'milano-sanremo': '2027-03-20',
  'tour-of-bruges': '2027-03-24',
  'e3-saxo-classic': '2027-03-26',
  'gent-wevelgem': '2027-03-28',
  'dwars-door-vlaanderen': '2027-03-31',
  'ronde-van-vlaanderen': '2027-04-04',
  'paris-roubaix': '2027-04-11',
  'amstel-gold-race': '2027-04-18',
  'fleche-wallonne': '2027-04-21',
  'liege-bastogne-liege': '2027-04-25',
  'eschborn-frankfurt': '2027-05-01',
  'copenhagen-sprint': '2027-06-13',
  'san-sebastian': '2027-07-31',
  'cyclassics-hamburg': '2027-08-15',
  'bretagne-classic': '2027-08-22',
  'gp-quebec': '2027-09-10',
  'gp-montreal': '2027-09-12',
  'il-lombardia': '2027-10-09',
};

// Época 1 = 2026.
export const yearOf = (season) => 2025 + season;

const toUtc = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
export const daysBetween = (a, b) => Math.round((toUtc(b) - toUtc(a)) / 86400000);
export const dayOf = (iso) => daysBetween(`${iso.slice(0, 4)}-01-01`, iso) + 1;
export const shiftYear = (iso, year) => `${year}${iso.slice(4)}`;

// Janela de verão (estimativa de jogo; as regras reais da UCI mudaram em 2024): 1 a 15 de agosto.
export const WINDOWS = { winter: 'inverno', summer: { from: '08-01', to: '08-15' } };
export function windowAt(iso) {
  const md = iso.slice(5);
  return md >= WINDOWS.summer.from && md <= WINDOWS.summer.to ? 'summer' : null;
}

const dowOf = (iso) => new Date(`${iso}T00:00:00Z`).getUTCDay();
// Data da prova no ano `year`: 2026 e 2027 são as oficiais; para os anos seguintes (ainda sem calendário) usa-se o mesmo dia e mês
// de 2027 ajustado ao dia da semana da prova de 2027 (as clássicas correm sempre ao fim de semana ou a uma quarta). Simplificação de jogo.
export function raceDate(courseId, year) {
  if (year === 2026) return RACE_DATES[courseId];
  if (year === 2027) return RACE_DATES_2027[courseId];
  const base = RACE_DATES_2027[courseId];
  const same = shiftYear(base, year);
  let diff = dowOf(base) - dowOf(same); // −6..6
  if (diff > 3) diff -= 7;
  if (diff < -3) diff += 7;
  const t = Date.UTC(+same.slice(0, 4), +same.slice(5, 7) - 1, +same.slice(8, 10)) + diff * 86400000;
  return new Date(t).toISOString().slice(0, 10);
}

// Datas das etapas de uma volta: dias seguidos a partir da 1.ª etapa.
export function stageDates(courseId, year, count = 8) {
  const first = raceDate(courseId, year);
  const t = Date.UTC(+first.slice(0, 4), +first.slice(5, 7) - 1, +first.slice(8, 10));
  return Array.from({ length: count }, (_, i) => new Date(t + i * 86400000).toISOString().slice(0, 10));
}
