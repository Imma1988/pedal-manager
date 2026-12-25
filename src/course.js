// Percurso = sequência de troços. Troço: { type, km, gradient }.
// `extra` junta campos opcionais (id, fonte, `moments`: [{ km, text }], ...). Tem de ser JSON puro.
export function buildCourse(name, segments, extra = {}) {
  const totalKm = segments.reduce((sum, s) => sum + s.km, 0);
  return { name, segments, totalKm, ...extra };
}

export function segmentAt(course, km) {
  let start = 0;
  for (const seg of course.segments) {
    if (km < start + seg.km) return seg;
    start += seg.km;
  }
  return course.segments[course.segments.length - 1];
}

// Km em que termina o troço que contém `km` (sempre > km, salvo no fim do percurso).
export function segmentEnd(course, km) {
  let end = 0;
  for (const seg of course.segments) {
    end += seg.km;
    if (km < end - 1e-9) return end;
  }
  return course.totalKm;
}

// Quilómetros em que a corrida pausa sozinha.
// Se o percurso define `moments`, valem só esses (mais os "faltam 30 km"); senão, a regra automática das subidas duras.
export function keyMoments(course) {
  const moments = new Set([course.totalKm - 30]);
  if (course.moments) {
    for (const m of course.moments) moments.add(m.km);
    return [...moments].filter((km) => km > 0).sort((a, b) => a - b);
  }
  let start = 0;
  for (const seg of course.segments) {
    if (seg.type === 'subida' && seg.gradient >= 6) moments.add(start - 2);
    start += seg.km;
  }
  return [...moments].filter((km) => km > 0).sort((a, b) => a - b);
}

// Porque é que a corrida pára neste km (texto para o relato).
export function momentInfo(course, km) {
  const custom = course.moments?.find((m) => Math.abs(m.km - km) < 1e-9);
  if (custom) return custom.text;
  let start = 0;
  for (const seg of course.segments) {
    if (seg.type === 'subida' && seg.gradient >= 6 && Math.abs(start - 2 - km) < 1e-9) {
      return `A subida decisiva começa daqui a 2 km (${seg.km} km a ${seg.gradient} %)`;
    }
    start += seg.km;
  }
  if (Math.abs(course.totalKm - 30 - km) < 1e-9) return 'Faltam 30 km para a meta';
  return 'Momento-chave';
}

// Última subida do percurso: { start, end } em km, ou null se não houver.
export function lastClimb(course) {
  let start = 0;
  let found = null;
  for (const seg of course.segments) {
    if (seg.type === 'subida') found = { start, end: start + seg.km };
    start += seg.km;
  }
  return found;
}

export function lastClimbStart(course) {
  const c = lastClimb(course);
  return c ? c.start : course.totalKm;
}

export const sampleClassic = buildCourse('Clássica de teste', [
  { type: 'plano', km: 40, gradient: 0 },
  { type: 'colinas', km: 50, gradient: 2 },
  { type: 'pave', km: 20, gradient: 0 },
  { type: 'plano', km: 30, gradient: 0 },
  { type: 'colinas', km: 48, gradient: 2 },
  { type: 'subida', km: 5, gradient: 8 },
  { type: 'descida', km: 4, gradient: -6 },
  { type: 'final', km: 3, gradient: 0 },
]);
