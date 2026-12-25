import { COURSES2026, courseById } from '../src/courses2026';
import { segmentAt } from '../src/course';

const TIPOS = ['plano', 'colinas', 'pave', 'subida', 'descida', 'final'];
const ids = ['strade-bianche', 'milano-sanremo', 'ronde-van-vlaanderen', 'paris-roubaix', 'amstel-gold-race', 'fleche-wallonne', 'liege-bastogne-liege', 'il-lombardia'];
const soma = (c, tipo) => c.segments.filter((s) => s.type === tipo).reduce((a, s) => a + s.km, 0);
const conta = (c, tipo) => c.segments.filter((s) => s.type === tipo).length;

test('há 8 percursos com os ids e a ordem do calendário', () => {
  expect(COURSES2026.map((c) => c.id)).toEqual(ids);
});

describe.each(COURSES2026.map((c) => [c.id, c]))('percurso %s', (_id, c) => {
  test('é válido', () => {
    expect(Math.abs(c.totalKm - c.officialKm)).toBeLessThanOrEqual(1);
    expect(Number.isInteger(c.totalKm)).toBe(true);
    for (const s of c.segments) {
      expect(TIPOS).toContain(s.type);
      expect(Number.isInteger(s.km) && s.km >= 1).toBe(true);
      expect(Number.isFinite(s.gradient)).toBe(true);
    }
    expect(c.segments[c.segments.length - 1].type).toBe('final');
    expect(c.source.length).toBeGreaterThanOrEqual(1);
    expect(c.estimate).toBe(true);
  });

  test('tem 1 a 4 momentos-chave dentro do percurso', () => {
    expect(c.moments.length).toBeGreaterThanOrEqual(1);
    expect(c.moments.length).toBeLessThanOrEqual(4);
    for (const m of c.moments) {
      expect(m.km).toBeGreaterThan(0);
      expect(m.km).toBeLessThan(c.totalKm);
      expect(m.km).not.toBe(c.totalKm - 30);
      expect(typeof m.text).toBe('string');
    }
  });

  test('os pontos de referência caem no tipo certo', () => {
    expect(c.landmarks.length).toBeGreaterThanOrEqual(1);
    for (const l of c.landmarks) {
      const ok = [l.km - 1, l.km, l.km + 1].some((k) => segmentAt(c, k).type === l.type);
      if (!ok) throw new Error(`${c.id}: ${l.name} (km ${l.km}) não cai em ${l.type}`);
    }
  });

  test('o perfil de altitude não deriva (as subidas são compensadas por descidas e ondulações)', () => {
    let alt = 0;
    let max = 0;
    let min = 0;
    for (const sg of c.segments) {
      alt += sg.km * sg.gradient * 10;
      max = Math.max(max, alt);
      min = Math.min(min, alt);
    }
    expect(max).toBeLessThanOrEqual(900);
    expect(min).toBeGreaterThanOrEqual(-150);
    // as provas que acabam em subida (Strade Bianche, Flèche) acabam em cima; as outras voltam perto de baixo
    const acabaEmCima = ['strade-bianche', 'fleche-wallonne'].includes(c.id);
    if (!acabaEmCima) expect(alt).toBeLessThanOrEqual(150);
  });

  test('é serializável', () => {
    expect(JSON.parse(JSON.stringify(c))).toEqual(c);
  });
});

test('valores conhecidos de 2026', () => {
  const por = (id) => courseById(id);
  expect(por('milano-sanremo').officialKm).toBe(298);
  expect(por('paris-roubaix').officialKm).toBe(258.3);
  expect(por('liege-bastogne-liege').officialKm).toBe(259.5);
  expect(por('strade-bianche').officialKm).toBe(201);

  const roubaix = por('paris-roubaix');
  expect(soma(roubaix, 'pave')).toBeGreaterThanOrEqual(52);
  expect(soma(roubaix, 'pave')).toBeLessThanOrEqual(58);
  expect(conta(roubaix, 'pave')).toBeGreaterThanOrEqual(20);
  // início dos sectores 5 estrelas (os km arredondam-se a troços inteiros: janela de ±1 km)
  for (const km of [163, 209.7, 241.2]) expect([km - 1, km, km + 1].some((k) => segmentAt(roubaix, k).type === 'pave')).toBe(true);

  const strade = por('strade-bianche');
  expect(soma(strade, 'pave')).toBeGreaterThanOrEqual(60);
  expect(soma(strade, 'pave')).toBeLessThanOrEqual(68);

  expect(conta(por('ronde-van-vlaanderen'), 'subida')).toBeGreaterThanOrEqual(12);

  const sanremo = por('milano-sanremo');
  const poggio = sanremo.landmarks.find((l) => l.name === 'Poggio');
  const cipressa = sanremo.landmarks.find((l) => l.name === 'Cipressa');
  expect(Math.abs(poggio.km - (sanremo.totalKm - 5.6))).toBeLessThanOrEqual(1);
  expect(cipressa.km).toBeLessThan(poggio.km);
  expect(poggio.type).toBe('subida');

  const liege = por('liege-bastogne-liege');
  expect(segmentAt(liege, 225.5).type).toBe('subida');
  expect(segmentAt(liege, 246.2).type === 'subida' || segmentAt(liege, 245.4).type === 'subida').toBe(true);
});

test('courseById devolve o percurso certo e undefined para id desconhecido', () => {
  expect(courseById('paris-roubaix').name).toMatch(/Roubaix/);
  expect(courseById('nao-existe')).toBeUndefined();
});
