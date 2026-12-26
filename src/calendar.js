// Calendário anual: datas das provas, dias entre provas, ano civil e janelas de mercado. Puro, sem React.
// Fonte das datas: calendário UCI WorldTour masculino 2026 (Wikipedia + Domestique Cycling; GP Québec/Montréal confirmados nos PDFs
// do organizador). As épocas seguintes repetem o mesmo dia e mês no ano seguinte (simplificação de jogo).
export const RACE_DATES = {
  'cadel-evans-great-ocean-road': '2026-02-01',
  'omloop-het-nieuwsblad': '2026-02-28',
  'strade-bianche': '2026-03-07',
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
