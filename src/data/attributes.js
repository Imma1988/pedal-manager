// Atributos derivados da especialidade e do escalão. ESTIMATIVAS (não são dados oficiais).
export const ATTRS = ['montanha', 'contrarrelogio', 'sprint', 'classicas', 'resistencia', 'descida'];
export const SPECIALTY = { trep: 'Trepador', sprint: 'Sprinter', clas: 'Clássico', rol: 'Rolador', greg: 'Gregário' };
export const TYPES = ['trep', 'sprint', 'clas', 'rol', 'greg'];

const MAIN = { trep: 'montanha', sprint: 'sprint', clas: 'classicas', rol: 'contrarrelogio', greg: 'resistencia' };
const MAIN_BY_TIER = { 1: 92, 2: 84, 3: 75, 4: 62 };
// Diferença de cada atributo para o principal, por especialidade.
const OFFSET = {
  trep: { montanha: 0, resistencia: -4, descida: -12, contrarrelogio: -14, classicas: -15, sprint: -35 },
  sprint: { sprint: 0, resistencia: -14, descida: -15, classicas: -20, contrarrelogio: -25, montanha: -35 },
  clas: { classicas: 0, resistencia: -4, descida: -10, sprint: -14, montanha: -14, contrarrelogio: -14 },
  rol: { contrarrelogio: 0, resistencia: -8, classicas: -14, descida: -14, sprint: -22, montanha: -22 },
  greg: { resistencia: 0, classicas: -10, montanha: -12, contrarrelogio: -12, descida: -12, sprint: -22 },
};
const clamp = (v) => Math.min(99, Math.max(30, v));

export const mainAttr = (type) => MAIN[type];

export function deriveAttrs(type, tier) {
  const base = MAIN_BY_TIER[tier];
  const out = {};
  for (const a of ATTRS) out[a] = clamp(base + OFFSET[type][a]);
  return out;
}
