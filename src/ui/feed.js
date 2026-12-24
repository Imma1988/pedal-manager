// Relato legível: dá um nível a cada evento, filtra e junta o ruído.
// 3 = o meu líder, ou ordem/queda de alguém da minha equipa · 2 = o resto da minha equipa, ataque/fuga/queda de líder rival
// 1 = restantes (só no modo "Tudo") · 0 = meta (já está na classificação).
export const MODES = { importante: 2, tudo: 1 };
const FLICKER_KM = 4; // descolar e voltar em poucos km não conta como notícia

const URGENT = ['ataque', 'fuga', 'queda'];

// `opts.flicker`: ids "rider|km|kind" a tratar como ruído. `opts.decisiveFromKm`: a partir daqui o líder rival conta sempre.
export function levelOf(e, ridersById, teamId, opts = {}) {
  if (e.kind === 'momento') return 3;
  const r = ridersById.get(e.riderId);
  if (!r || e.kind === 'chegada') return 0;
  const noise = opts.flicker?.has(`${e.riderId}|${e.km}|${e.kind}`);
  if (r.teamId === teamId) {
    if (r.role === 'lider' || URGENT.includes(e.kind)) return 3;
    return noise ? 1 : 2;
  }
  if (r.role === 'lider') {
    if (URGENT.includes(e.kind) || e.km >= (opts.decisiveFromKm ?? Infinity)) return noise ? 1 : 2;
  }
  return 1;
}

const VERB = {
  fuga: 'partem em fuga',
  descolou: 'descolam-se do grupo',
  apanhado: 'juntam-se ao grupo da frente',
  queda: 'caem',
  ataque: 'atacam',
};

const strip = (t) => t.replace(/^Km \d+: /, '');

// Pares descolou/apanhado do mesmo ciclista a menos de FLICKER_KM.
function flickers(log) {
  const byRider = new Map();
  for (const e of log) {
    if (e.kind !== 'descolou' && e.kind !== 'apanhado') continue;
    if (!byRider.has(e.riderId)) byRider.set(e.riderId, []);
    byRider.get(e.riderId).push(e);
  }
  const out = new Set();
  for (const list of byRider.values()) {
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1];
      const b = list[i];
      if (a.kind !== b.kind && b.km - a.km <= FLICKER_KM) {
        out.add(`${a.riderId}|${a.km}|${a.kind}`);
        out.add(`${b.riderId}|${b.km}|${b.kind}`);
      }
    }
  }
  return out;
}

// log (cronológico) → itens do mais recente para o mais antigo.
export function buildFeed(log, riders, teamId, mode = 'importante', limit = 40, decisiveFromKm = Infinity, teamNames = {}) {
  const byId = new Map(riders.map((r) => [r.id, r]));
  const min = MODES[mode] ?? MODES.importante;
  const opts = { flicker: flickers(log), decisiveFromKm };
  const items = [];
  const groups = new Map();
  for (let i = log.length - 1; i >= 0; i--) {
    const e = log[i];
    const level = levelOf(e, byId, teamId, opts);
    if (level < min) continue;
    const text = strip(e.text);
    if (e.kind === 'momento') {
      items.push({ key: `momento-${e.km}`, riderId: null, kind: 'momento', km: e.km, level, count: 1, text, cause: e.cause, mine: false, name: null, teamName: null, rest: text });
      continue;
    }
    const who = byId.get(e.riderId);
    const single = {
      key: `${e.riderId}-${e.km}-${e.kind}`,
      riderId: e.riderId,
      kind: e.kind,
      km: e.km,
      level,
      count: 1,
      text,
      cause: e.cause,
      mine: who.teamId === teamId,
      name: who.name,
      teamName: teamNames[who.teamId] ?? who.teamId,
      rest: text.startsWith(who.name) ? text.slice(who.name.length).trim() : text,
    };
    if (level > 1) {
      items.push(single);
      continue;
    }
    const gk = `${e.km}|${e.kind}`;
    const g = groups.get(gk);
    if (!g) {
      groups.set(gk, { item: single, names: [byId.get(e.riderId).name] });
      items.push(single);
    } else {
      g.names.push(byId.get(e.riderId).name);
      g.item.count = g.names.length;
    }
  }
  for (const { item, names } of groups.values()) {
    if (item.count > 1) {
      item.text = `${item.count} ciclistas ${VERB[item.kind] ?? item.kind}`;
      item.cause = item.count === 2 ? `${names[1]} e ${names[0]}` : `${names[names.length - 1]}, ${names[names.length - 2]} e mais ${item.count - 2}`;
      item.riderId = null;
      item.mine = false;
      item.name = null;
      item.teamName = null;
      item.rest = item.text;
    }
  }
  return items.slice(0, limit);
}

const ROLE_ORDER = { lider: 0, sprinter: 1, gregario: 2 };

// A minha equipa: função, energia, ordem e em que grupo vai (índice em `groups`, 0 = frente) com a diferença.
export function buildRoster(state, groups, teamId) {
  const where = new Map();
  groups.forEach((g, i) => g.riderIds.forEach((id) => where.set(id, { groupIndex: i, gapSec: g.gapSec })));
  return state.riders
    .filter((r) => r.teamId === teamId)
    .sort((a, b) => (ROLE_ORDER[a.role] ?? 3) - (ROLE_ORDER[b.role] ?? 3))
    .map((r) => ({ id: r.id, name: r.name, role: r.role, energy: r.energy, order: r.order, ...(where.get(r.id) ?? { groupIndex: 0, gapSec: 0 }) }));
}

const rate = (r) => (r.attrs ? r.attrs.montanha + r.attrs.classicas : 0);
const ROLE_RANK = { lider: 0, sprinter: 1, gregario: 2 };

// Quem vai em cada grupo: o favorito (melhor líder, senão sprinter, senão o melhor classificado) e a lista ordenada.
export function buildGroupInfo(state, groups, teamId, teamNames = {}) {
  const byId = new Map(state.riders.map((r) => [r.id, r]));
  return groups.map((g, index) => {
    const riders = g.riderIds
      .map((id) => byId.get(id))
      .filter(Boolean)
      .sort((a, b) => (ROLE_RANK[a.role] ?? 3) - (ROLE_RANK[b.role] ?? 3) || rate(b) - rate(a))
      .map((r) => ({ id: r.id, name: r.name, role: r.role, teamName: teamNames[r.teamId] ?? r.teamId, mine: r.teamId === teamId }));
    const first = riders[0];
    return { index, size: riders.length, gapSec: g.gapSec, star: first ? { id: first.id, name: first.name, mine: first.mine } : null, riders };
  });
}

// Favoritos da prova: os líderes por força (montanha + clássicas), com o grupo onde vão. Sem energia: isso o director não vê.
export function buildFavorites(state, groups, teamId, teamNames = {}) {
  const where = new Map();
  groups.forEach((g, i) => g.riderIds.forEach((id) => where.set(id, { groupIndex: i, gapSec: g.gapSec })));
  return state.riders
    .filter((r) => r.role === 'lider')
    .sort((a, b) => rate(b) - rate(a))
    .map((r, i) => ({
      id: r.id,
      name: r.name,
      teamName: teamNames[r.teamId] ?? r.teamId,
      mine: r.teamId === teamId,
      rank: i + 1,
      top: i < 3,
      ...(where.get(r.id) ?? { groupIndex: 0, gapSec: 0 }),
    }));
}
