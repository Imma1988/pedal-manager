import { createRngState, nextFloat } from './rng';
import { segmentAt, segmentEnd } from './course';

// Valores iniciais; afinados na Tarefa 8.
const SKILL_BY_SEGMENT = {
  plano: 'resistencia',
  colinas: 'classicas',
  pave: 'classicas',
  subida: 'montanha',
  descida: 'descida',
  final: 'sprint',
};
const BASE_SPEED = { plano: 42, colinas: 36, pave: 34, subida: 18, descida: 55, final: 44 };
const ENERGY_COST = { plano: 0.64, colinas: 1.28, pave: 1.54, subida: 2.3, descida: 0, final: 2.05 };
const GROUP_GAP_SEC = 8;
const DEFAULT_ORDER = { lider: 'seguir', gregario: 'proteger', sprinter: 'esperar_sprint' };
const ORDER_EFFORT = { poupar: 0.8, esperar_sprint: 0.85, seguir: 0.88, proteger: 0.88, controlar: 0.92, fuga: 0.96, atacar: 1.0 };
const TEAM_EFFORT = { baixa: 0.95, normal: 1.0, alta: 1.08 };
const ALLOWED_ORDERS = {
  lider: ['seguir', 'atacar', 'esperar_sprint'],
  sprinter: ['seguir', 'atacar', 'esperar_sprint'],
  gregario: ['controlar', 'proteger', 'fuga', 'poupar'],
};
// Nestes tipos de terreno ninguém é obrigado a seguir o grupo: cada um anda ao seu ritmo.
const INDIVIDUAL = ['final', 'subida'];
const LEAVES_GROUP = ['atacar', 'fuga'];
// Em subida/final todos correm perto do limite (quem segue não é largado de graça); ninguém passa de CAP × capacidade.
const FOLLOW = { subida: 0.97 };
const CAP = 1.03;
// Ao abrigo de um grupo (5+), no plano e nas colinas aguenta-se um ritmo acima do que se faria sozinho:
// só as subidas e a falta de energia largam gente do pelotão.
const DRAFT_BOOST = { plano: 1.2, pave: 1.12, colinas: 1.08 };
const BUNCH_MIN_SIZE = 5;
// Fugitivos no mesmo grupo (3+) rodam juntos a um ritmo comum, com o mesmo abrigo.
const BREAK_MIN_SIZE = 3;
// Na 1.ª metade o pelotão deixa a fuga ir até esta diferença; depois, ou se a fuga a ultrapassar, persegue-a.
const CHASE_FROM = 0.5;
const ALLOWED_GAP_SEC = 180;
const CHASE_SHARE = 0.5; // fração do aproveitamento de rasto que o pelotão converte em ritmo de perseguição
const CHASE_RANGE_SEC = 1500;
const CHASE = { effort: 0.99 };
const CHASE_MIN_SIZE = 1;
const WHERE = { plano: 'no plano', colinas: 'nas colinas', pave: 'no pavé', subida: 'na subida', descida: 'na descida', final: 'na recta final' };
// Um evento por ciclista e km: se houver vários, fica o de maior prioridade.
const EVENT_PRIORITY = ['queda', 'ataque', 'fuga', 'chegada', 'descolou', 'apanhado'];

// Exportado só para varrer valores no teste de equilíbrio.
export const TUNING = { ORDER_EFFORT, TEAM_EFFORT, ENERGY_COST, CHASE, FOLLOW, DRAFT_BOOST };

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
// Condição do dia (0–100): forma 70, fadiga 0 e moral 50 não alteram nada.
const COND_DEFAULT = { forma: 70, fadiga: 0, moral: 50 };
const COND = { forma: 0.06, fadiga: 0.05, moral: 0.03, fadigaEnergia: 0.3 };
const condFactor = (r) =>
  1 + (COND.forma * (r.forma - 70)) / 50 - (COND.fadiga * r.fadiga) / 100 + (COND.moral * (r.moral - 50)) / 50;
// Com 40 ou mais de energia anda-se a 100 %; abaixo disso a velocidade cai até 80 % (um "gruppetto" nunca para).
// Igual para todos os papéis: um favorito esgotado nunca anda mais devagar que um gregário esgotado (como no real, onde
// o gregário se sacrifica primeiro). Quem ataca ou vai em fuga corre ao vento e paga o dobro da energia: é isso que
// faz as más ordens custarem (chega-se ao final sem pernas), em vez de um castigo de velocidade.
const ENERGY_FLOOR = 0.8;
const WIND_COST = 2;
export const energyFactor = (e) => (e >= 40 ? 1 : ENERGY_FLOOR + (1 - ENERGY_FLOOR) * (clamp(e, 0, 40) / 40));

export function createRace({ course, riders, playerTeamId, seed }) {
  return {
    course,
    km: 0,
    riders: riders.map((r) => {
      const c = {};
      for (const k of Object.keys(COND_DEFAULT)) c[k] = clamp(Number.isFinite(r[k]) ? r[k] : COND_DEFAULT[k], 0, 100);
      return {
      ...c,
      id: r.id,
      teamId: r.teamId,
      name: r.name,
      attrs: { ...r.attrs },
      role: r.role,
      timeSec: 0,
      energy: 100 - COND.fadigaEnergia * c.fadiga,
      spent: 0, // desgaste acumulado da corrida (não satura a 0 como a energia); serve para a fadiga entre provas
      order: DEFAULT_ORDER[r.role],
      finished: false,
      };
    }),
    seed,
    rng: createRngState(seed),
    log: [],
    playerTeamId,
    teamEffort: {},
  };
}

export function isFinished(state) {
  return state.riders.every((r) => r.finished);
}

function cluster(sorted) {
  const out = [];
  let current = null;
  for (const r of sorted) {
    if (current && r.timeSec - current.last <= GROUP_GAP_SEC) {
      current.riders.push(r);
      current.last = r.timeSec;
    } else {
      current = { riders: [r], last: r.timeSec };
      out.push(current);
    }
  }
  return out;
}

const byTime = (a, b) => a.timeSec - b.timeSec || (a.id < b.id ? -1 : 1);

export function groups(state) {
  const sorted = [...state.riders].sort(byTime);
  const first = sorted.length ? sorted[0].timeSec : 0;
  return cluster(sorted).map((g) => ({
    riderIds: g.riders.map((r) => r.id),
    timeSec: g.riders[0].timeSec,
    gapSec: g.riders[0].timeSec - first,
  }));
}

export function results(state) {
  return [...state.riders].sort(byTime).map((r, i) => ({
    riderId: r.id,
    teamId: r.teamId,
    position: i + 1,
    timeSec: r.timeSec,
  }));
}

function applyOrders(state, orders, events) {
  const where = WHERE[segmentAt(state.course, state.km).type];
  for (const [teamId, t] of Object.entries(orders.teams ?? {})) {
    if (t && TEAM_EFFORT[t.effort] !== undefined) state.teamEffort[teamId] = t.effort;
  }
  for (const [id, order] of Object.entries(orders.riders ?? {})) {
    const r = state.riders.find((x) => x.id === id);
    if (!r || r.finished || !ALLOWED_ORDERS[r.role].includes(order) || r.order === order) continue;
    if (LEAVES_GROUP.includes(r.order)) r.leftGroupKm = state.km; // deixou de atacar/ir em fuga: ainda não conta como "descolado"
    r.order = order;
    if (order === 'atacar') {
      events.push({ km: state.km, kind: 'ataque', riderId: r.id, text: `Km ${Math.round(state.km)}: ${r.name} ataca ${where}`, cause: 'ordem do director desportivo' });
    } else if (order === 'fuga') {
      events.push({ km: state.km, kind: 'fuga', riderId: r.id, text: `Km ${Math.round(state.km)}: ${r.name} parte em fuga ${where}`, cause: 'ordem do director desportivo' });
    }
  }
}

export function stepKm(state, orders = {}) {
  const events = [];
  const active = state.riders.filter((r) => !r.finished);
  if (active.length === 0) return events;
  applyOrders(state, orders, events);

  const course = state.course;
  // Um passo nunca atravessa a fronteira de um troço: assim troços fracionários contam com o seu terreno.
  const stepLen = Math.min(1, course.totalKm - state.km, segmentEnd(course, state.km) - state.km);
  const seg = segmentAt(course, state.km);
  const skillKey = SKILL_BY_SEGMENT[seg.type];
  // Subidas: o ritmo e o desgaste dependem da inclinação (8 % é a referência dos valores base). Corridas longas
  // pedalam-se mais poupadas por km (200 km é a referência).
  const climb = seg.type === 'subida' ? clamp(10 / (seg.gradient + 2), 0.6, 2.2) : 1;
  const climbCost = seg.type === 'subida' ? clamp(Math.sqrt(seg.gradient / 8), 0.5, 1.3) : 1;
  const pacing = Math.min(1, 200 / course.totalKm) ** 0.75;
  // `course.pace` calibra a velocidade média do percurso (as provas reais andam a 40–46 km/h; o valor base é mais lento).
  const base = Math.min(BASE_SPEED[seg.type] * climb, 40) * (course.pace ?? 1);

  const clusters = cluster([...active].sort(byTime));

  // Capacidade de cada ciclista neste km (ruído de ±2 %).
  const info = new Map();
  for (const r of active) {
    const skill = r.attrs[skillKey];
    const noise = (nextFloat(state.rng) * 2 - 1) * (seg.type === 'final' ? 0.06 : 0.02);
    const vFresh = base * (0.88 + 0.24 * (skill / 100)) * condFactor(r);
    const vmax = vFresh * energyFactor(r.energy) * (1 + noise);
    let orderEffort = ORDER_EFFORT[r.order] ?? 0.9;
    if (FOLLOW[seg.type] && r.order !== 'poupar') orderEffort = Math.max(orderEffort, FOLLOW[seg.type]);
    const effort = orderEffort * TEAM_EFFORT[state.teamEffort[r.teamId] ?? 'normal'];
    info.set(r.id, { vFresh, vmax, chosen: vmax * Math.min(effort, CAP) });
  }

  // Ritmo do grupo: quem controla puxa (o maior ritmo entre eles); sem ninguém a controlar,
  // a mediana de quem fica. Quem ataca ou vai em fuga corre ao seu ritmo e sai do grupo.
  const speeds = new Map();
  const drafting = new Map();
  const puller = new Map();
  clusters.forEach((g, k) => {
    const stay = g.riders.filter((r) => !LEAVES_GROUP.includes(r.order));
    const controllers = stay.filter((r) => r.order === 'controlar');
    const pool = (controllers.length ? controllers : stay).map((r) => info.get(r.id).chosen).sort((a, b) => a - b);
    let pace = controllers.length ? pool[pool.length - 1] : pool.length ? pool[Math.floor(pool.length / 2)] : 0;
    // Um grupo grande persegue o grupo que tem à frente se estiver ao alcance.
    const gapAhead = k > 0 ? g.riders[0].timeSec - clusters[k - 1].last : 0;
    const late = state.km >= course.totalKm * CHASE_FROM;
    const chasing = k > 0 && g.riders.length >= CHASE_MIN_SIZE && gapAhead <= CHASE_RANGE_SEC && (late || gapAhead > ALLOWED_GAP_SEC);
    if (chasing && stay.length) {
      const caps = stay.map((r) => info.get(r.id).vmax).sort((a, b) => a - b);
      // Um pelotão que persegue reveza-se à frente: vai bem acima do ritmo de um ciclista isolado.
      const chaseBoost = g.riders.length >= BUNCH_MIN_SIZE ? 1 + ((DRAFT_BOOST[seg.type] ?? 1) - 1) * CHASE_SHARE : 1;
      // ...mas não a um ritmo que desfaça o próprio pelotão: no máximo o que 9 em cada 10 aguentam.
      const holdable = caps[Math.floor(caps.length / 10)] * (g.riders.length >= BUNCH_MIN_SIZE ? DRAFT_BOOST[seg.type] ?? 1 : 1);
      pace = Math.max(pace, Math.min(CHASE.effort * caps[Math.floor(caps.length / 2)] * chaseBoost, holdable));
    }
    const boost = g.riders.length >= BUNCH_MIN_SIZE ? DRAFT_BOOST[seg.type] ?? 1 : 1;
    const breakers = g.riders.filter((r) => r.order === 'fuga');
    const breakCaps = breakers.map((r) => info.get(r.id).chosen).sort((a, b) => a - b);
    const breakPace = breakers.length >= 2 ? breakCaps[Math.floor(breakCaps.length / 2)] : 0;
    const breakBoost = breakers.length >= BREAK_MIN_SIZE ? 1 + ((DRAFT_BOOST[seg.type] ?? 1) - 1) * 0.4 : 1;
    const head = controllers.length ? controllers.reduce((a, b) => (info.get(b.id).chosen > info.get(a.id).chosen ? b : a)) : null;
    for (const r of g.riders) {
      const i = info.get(r.id);
      const leaves = LEAVES_GROUP.includes(r.order);
      // No final cada um corre por si (decide o sprint).
      speeds.set(r.id, seg.type === 'final' ? i.vmax : INDIVIDUAL.includes(seg.type) ? i.chosen : r.order === 'fuga' && breakPace ? Math.min(i.vmax * breakBoost, breakPace) : leaves ? i.chosen : Math.min(i.vmax * boost, pace));
      drafting.set(r.id, g.riders.length >= 5 && !leaves && r.order !== 'controlar');
      puller.set(r.id, head ? head.name : null);
    }
  });

  for (const r of active) {
    const i = info.get(r.id);
    const speed = speeds.get(r.id);
    r.timeSec += (3600 / speed) * stepLen;

    let cost = ENERGY_COST[seg.type] * climbCost * pacing * (speed / i.vFresh) ** 4 * (1 - (0.4 * r.attrs.resistencia) / 100);
    if (drafting.get(r.id)) cost *= 0.75;
    else if (LEAVES_GROUP.includes(r.order)) cost *= WIND_COST; // sozinho ou em fuga corre ao vento
    r.spent += cost * stepLen;
    r.energy = clamp(r.energy - cost * stepLen + (seg.type === 'descida' ? 0.5 * stepLen : 0), 0, 100);
    // Aviso (só do meu líder; a energia dos rivais não se mostra): abaixo de 40 a velocidade começa a cair.
    if (r.teamId === state.playerTeamId && r.role === 'lider' && !r.tiredWarned && r.energy < 40) {
      r.tiredWarned = true;
      events.push({ km: state.km, kind: 'cansaco', riderId: r.id, text: `Km ${Math.round(state.km)}: ${r.name} está a ficar sem pernas`, cause: `energia ${Math.round(r.energy)}: abaixo de 40 perde ritmo; poupa-o ou deixa o grupo ir` });
    }

    const crashChance = 0.0004 * stepLen * (seg.type === 'pave' || seg.type === 'descida' ? 2 : 1);
    if (nextFloat(state.rng) < crashChance) {
      r.timeSec += 60;
      r.energy = clamp(r.energy - 20, 0, 100);
      events.push({ km: state.km, kind: 'queda', riderId: r.id, text: `Km ${Math.round(state.km)}: ${r.name} cai ${WHERE[seg.type]}`, cause: `queda ${WHERE[seg.type]}` });
    }
  }

  state.km = Math.min(state.km + stepLen, course.totalKm);

  // Quem se separa de um grupo? Em cada grupo de antes, o fragmento com mais gente que fica (a "maioria") é o grupo;
  // os outros fragmentos descolaram-se (se a separação não foi por ordem de fuga/ataque). O inverso nas junções.
  const beforeOf = new Map();
  clusters.forEach((g, k) => g.riders.forEach((r) => beforeOf.set(r.id, k)));
  const afterClusters = cluster([...active].sort(byTime));
  const afterOf = new Map();
  afterClusters.forEach((g, k) => g.riders.forEach((r) => afterOf.set(r.id, k)));
  const fragments = (riders, keyOf) => {
    const m = new Map();
    for (const r of riders) {
      const key = keyOf.get(r.id);
      if (!m.has(key)) m.set(key, []);
      m.get(key).push(r);
    }
    return [...m.entries()];
  };
  const weight = (f) => f.filter((r) => !LEAVES_GROUP.includes(r.order)).length * 1000 + f.length;
  clusters.forEach((g) => {
    if (g.riders.length < 2) return;
    const frags = fragments(g.riders, afterOf);
    if (frags.length < 2) return;
    const main = frags.reduce((best, f) => (weight(f[1]) > weight(best[1]) ? f : best));
    for (const [key, f] of frags) {
      if (key === main[0]) continue;
      for (const r of f) {
        if (LEAVES_GROUP.includes(r.order)) continue;
        if (r.leftGroupKm !== undefined && state.km - r.leftGroupKm <= 30) continue; // acabou a fuga/ataque: separa-se por ter feito esse esforço
        // Quem acabou de cair já tem a queda no relato: não é um "descolou" por falta de energia.
        if (state.log.some((e) => e.kind === 'queda' && e.riderId === r.id && state.km - e.km <= 3) || events.some((e) => e.kind === 'queda' && e.riderId === r.id)) continue;
        events.push({ km: state.km, kind: 'descolou', riderId: r.id, text: `Km ${Math.round(state.km)}: ${r.name} descola-se do grupo ${WHERE[seg.type]}`, cause: `energia ${Math.round(r.energy)} ${WHERE[seg.type]}, ritmo do grupo acima da sua capacidade` });
      }
    }
  });
  afterClusters.forEach((g) => {
    const frags = fragments(g.riders, beforeOf);
    if (frags.length < 2) return;
    const main = frags.reduce((best, f) => (f[1].length > best[1].length ? f : best));
    for (const [key, f] of frags) {
      if (key === main[0]) continue;
      const caught = key < main[0]; // estava à frente: foi apanhado pelo grupo de trás
      const chaser = caught ? main[1] : f;
      const by = puller.get(chaser[0].id);
      for (const r of f) {
        events.push({
          km: state.km,
          kind: 'apanhado',
          riderId: r.id,
          text: caught ? `Km ${Math.round(state.km)}: ${r.name} é apanhado pelo grupo ${WHERE[seg.type]}` : `Km ${Math.round(state.km)}: ${r.name} junta-se ao grupo da frente ${WHERE[seg.type]}`,
          cause: by ? `puxado por ${by}` : 'ritmo do pelotão fechou a diferença',
        });
      }
    }
  });

  if (state.km >= course.totalKm - 1e-9) {
    for (const r of [...active].sort(byTime)) {
      r.finished = true;
      events.push({ km: state.km, kind: 'chegada', riderId: r.id, text: `${r.name} cruza a meta`, cause: 'fim do percurso' });
    }
  }

  // Um evento por ciclista e km dentro do mesmo passo (o relato anterior não conta: ordens e
  // "descolou" podem partilhar o mesmo km sem se apagarem).
  const seen = new Set();
  const unique = [];
  for (const e of [...events].sort((a, b) => EVENT_PRIORITY.indexOf(a.kind) - EVENT_PRIORITY.indexOf(b.kind))) {
    const key = `${e.riderId}@${e.km}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(e);
  }
  state.log.push(...unique);
  return unique;
}
