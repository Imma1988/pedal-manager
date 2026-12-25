// Cores tiradas do material: asfalto, giz da estrada, camisola amarela, tijolo, laranja de alto de montanha.
export const C = {
  bg: '#17181A',
  surface: '#1F2124',
  line: '#2E3135',
  text: '#F1EEE6',
  muted: '#9A9890',
  accent: '#E4B91F',
  onAccent: '#17181A',
  good: '#7DB872',
  warn: '#E08A3C',
  bad: '#E5604D',
  info: '#6FA8C9',
  pave: '#C9A27A', // pavé e terra: tom de pedra, distinto da subida (laranja) e da descida (azul)
};

export const SP = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const R = { sm: 6, md: 8 };
export const NUM = { fontVariant: ['tabular-nums'] };

// Números e títulos em condensada desportiva; texto corrido na fonte do sistema.
export const F = { display: 'BarlowCondensed_700Bold', semi: 'BarlowCondensed_600SemiBold' };

// Cor do tipo de evento (aplicada ao quilómetro, sem etiquetas).
export const KIND = {
  ataque: C.bad,
  fuga: C.info,
  queda: C.bad,
  descolou: C.warn,
  cansaco: C.warn,
  apanhado: C.good,
  chegada: C.muted,
};
