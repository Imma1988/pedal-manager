import React, { useEffect, useRef, useState } from 'react';
import { View, Text, FlatList, ScrollView, StyleSheet, Platform, StatusBar } from 'react-native';
import { groups as getGroups, results, isFinished } from '../engine';
import { createSession, setPlayer, tick, resume, simulateRace } from './session';
import { raceField, raceSeed, courseOf, stageIndexOf } from '../game';
import Profile from './Profile';
import OrderBar, { TimeControl } from './OrderBar';
import { Meter, FadeIn, Pressy, Pulse } from './kit';
import { buildFeed, buildRoster, buildGroupInfo, buildFavorites } from './feed';
import { kmDelay, DELAY } from './pacing';
import { C, R, SP, NUM, F, KIND } from './theme';
import { fmtTime, fmtGap, energyColor } from './format';

const ROLE = { lider: 'Líder', sprinter: 'Sprinter', gregario: 'Gregário' };
const ORDER = { seguir: 'Segue', atacar: 'Ataca', esperar_sprint: 'Espera sprint', controlar: 'Controla', proteger: 'Protege', fuga: 'Em fuga', poupar: 'Poupa' };

const SMALL_GROUP = 8; // até este tamanho a lista mostra todos os nomes; acima resume os gregários rivais
const TOP = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) + 8 : 52;

// A corrida da prova `raceIndex` do jogo. Ao terminar, "Ver resultado" entrega o estado final a `onFinish`
// (o jogo só muda aí: sair a meio perde só esta corrida).
export default function RaceScreen({ game, raceIndex, lineup, onFinish }) {
  const session = useRef(null);
  if (!session.current) {
    const stage = stageIndexOf(game.calendar[raceIndex]) ?? 0; // etapa atual (0 numa clássica)
    session.current = createSession({
      seed: raceSeed(game, raceIndex, stage),
      course: courseOf(game, raceIndex, stage),
      field: raceField(game, raceIndex, lineup, stage),
      playerTeamId: game.playerTeamId,
    });
  }
  const s = session.current;
  const PLAYER_TEAM = s.playerTeamId;
  const [, setVersion] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [mode, setMode] = useState('importante');
  const [openRider, setOpenRider] = useState(null); // grupo aberto = o grupo onde vai este ciclista (acompanha-o entre km)
  const bump = () => setVersion((v) => v + 1);
  const strip = useRef(null);
  const scrolledFor = useRef(-1); // índice do meu grupo para o qual já centrei a lista
  const hold = useRef(DELAY.minor); // quanto tempo o km actual fica no ecrã (s a ×1)
  const finished = isFinished(s.state);

  useEffect(() => {
    if (speed === 0 || finished) return undefined;
    let id;
    const loop = () => {
      const events = tick(s);
      if (s.paused) {
        setSpeed(0);
        setOpenRider(null);
      }
      bump();
      if (s.paused) return;
      const mine = (rid) => s.state.riders.find((r) => r.id === rid)?.teamId === PLAYER_TEAM;
      hold.current = kmDelay(events, mine, s.state.km, s.state.course.totalKm);
      id = setTimeout(loop, (1000 * hold.current) / speed);
    };
    id = setTimeout(loop, (1000 * hold.current) / speed);
    return () => clearTimeout(id);
  }, [speed, s, finished]);

  const simulateRest = () => {
    simulateRace(s);
    setSpeed(0);
    setOpenRider(null);
    bump();
  };
  const onSpeed = (v) => {
    if (v > 0 && s.paused) resume(s);
    setSpeed(v);
  };
  const state = s.state;
  const paused = s.paused && !finished;
  const gs = getGroups(state);
  const leader = state.riders.find((r) => r.teamId === PLAYER_TEAM && r.role === 'lider');
  const myIdx = gs.findIndex((g) => g.riderIds.includes(leader.id));
  const nameOf = (id) => state.riders.find((r) => r.id === id)?.name ?? id;
  const teamNames = Object.fromEntries(s.field.teams.map((t) => [t.id, t.name]));
  const feed = mode === 'equipa' || mode === 'favoritos' ? [] : buildFeed(state.log, state.riders, PLAYER_TEAM, mode, 40, state.course.totalKm - 40, teamNames);
  const ginfo = buildGroupInfo(state, gs, PLAYER_TEAM, teamNames);
  const gOpen = openRider !== null ? ginfo.find((g) => g.riders.some((r) => r.id === openRider)) ?? null : null;
  const favorites = mode === 'favoritos' ? buildFavorites(state, gs, PLAYER_TEAM, teamNames) : [];
  const roster = mode === 'equipa' ? buildRoster(state, gs, PLAYER_TEAM) : [];
  const myTeamName = teamNames[PLAYER_TEAM];
  const final = finished ? results(state) : null;
  const myPos = final ? final.find((r) => r.riderId === leader.id).position : null;
  const here = gs[myIdx];

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Pulse active={paused}><Text style={[styles.race, paused && { color: C.accent }]} numberOfLines={1}>{paused ? s.pauseText ?? 'Momento-chave: ordens' : state.course.name}</Text></Pulse>
          <Text style={[styles.km, NUM]}>km {Math.round(state.km)}<Text style={styles.kmTotal}> / {state.course.totalKm}</Text></Text>
        </View>
        {finished ? null : <TimeControl speed={speed} onSpeed={onSpeed} />}
      </View>
      <View style={styles.progress}><Meter value={state.km / state.course.totalKm} color={C.accent} height={3} /></View>
      {finished ? null : (
        <View style={styles.simRow}>
          <Pressy onPress={simulateRest} accessibilityLabel="Simular o resto da corrida com as ordens atuais" style={styles.simBtn}>
            <Text style={styles.simText}>Simular o resto ›</Text>
          </Pressy>
        </View>
      )}

      <Profile course={state.course} km={state.km} groups={gs} myGroupIndex={myIdx} />

      <View style={styles.leader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.leaderName} numberOfLines={1}>{leader.name}</Text>
          <Text style={[styles.sub, NUM]}>
            {myIdx === 0 ? 'Grupo da frente' : `${myIdx + 1}.º grupo, ${fmtGap(here.gapSec)}`}, {here.riderIds.length} {here.riderIds.length === 1 ? 'ciclista' : 'ciclistas'}
          </Text>
          <Text style={[styles.sub, NUM]}>Forma {Math.round(leader.forma)} · Fadiga {Math.round(leader.fadiga)} · Moral {Math.round(leader.moral)}</Text>
        </View>
        <View style={styles.energyBox}>
          <Text style={[styles.energy, { color: energyColor(leader.energy) }]}>{Math.round(leader.energy)}</Text>
          <Text style={styles.sub}>energia</Text>
        </View>
      </View>
      <View style={styles.energyBar}><Meter value={leader.energy / 100} color={energyColor(leader.energy)} height={4} /></View>

      <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} style={styles.groupsScroll} contentContainerStyle={styles.groups}>
        {gs.map((g, i) => (
          <View
            key={i}
            onLayout={i === myIdx ? (e) => {
              // Só centra quando o meu grupo muda de posição e nada está aberto: não volta atrás enquanto vês outro grupo.
              if (scrolledFor.current === myIdx || openRider !== null) return;
              scrolledFor.current = myIdx;
              strip.current?.scrollTo({ x: e.nativeEvent.layout.x > 200 ? e.nativeEvent.layout.x - SP.lg : 0, animated: true });
            } : undefined}
          >
            <Pressy
              onPress={() => setOpenRider(gOpen?.index === i ? null : ginfo[i]?.riders[0]?.id ?? null)}
              selected={gOpen?.index === i}
              accessibilityLabel={`${i === myIdx ? 'O teu grupo: ' : ''}${g.riderIds.length} ciclistas, ${fmtGap(g.gapSec)}${ginfo[i]?.star ? `, com ${ginfo[i].star.name}` : ''}. Toca para ver quem vai no grupo`}
              style={[styles.group, i === myIdx && styles.groupMine, gOpen?.index === i && styles.groupOpen]}
            >
              <Text style={[styles.groupGap, NUM, i === myIdx && { color: C.accent }]}>{fmtGap(g.gapSec)}</Text>
              <Text style={[styles.groupN, NUM, i === myIdx && { color: C.accent }]}>{g.riderIds.length}</Text>
              {ginfo[i]?.star ? <Text style={[styles.groupStar, ginfo[i].star.mine && { color: C.accent }]} numberOfLines={1}>{ginfo[i].star.name.split(' ').slice(-1)[0]}</Text> : null}
            </Pressy>
          </View>
        ))}
      </ScrollView>
      {gOpen && !finished ? (
        <View style={styles.groupPanel}>
          <Text style={styles.groupPanelTitle}>{gOpen.index === 0 ? 'Grupo da frente' : `${gOpen.index + 1}.º grupo, ${fmtGap(gOpen.gapSec)}`} · {gOpen.size} {gOpen.size === 1 ? 'ciclista' : 'ciclistas'}</Text>
          <ScrollView style={{ maxHeight: 92 }}>
            {gOpen.riders.filter((r) => r.role !== 'gregario' || r.mine || gOpen.size <= SMALL_GROUP).map((r) => (
              <View key={r.id} style={styles.groupRow}>
                <Text style={[styles.groupRowName, r.mine && styles.mineName]} numberOfLines={1}>{r.name}</Text>
                <Text style={styles.cause} numberOfLines={1}>{ROLE[r.role] ?? r.role} · {r.teamName}</Text>
              </View>
            ))}
            {gOpen.size > SMALL_GROUP && gOpen.riders.filter((r) => r.role === 'gregario' && !r.mine).length > 0 ? (
              <Text style={styles.cause}>+ {gOpen.riders.filter((r) => r.role === 'gregario' && !r.mine).length} gregários de outras equipas</Text>
            ) : null}
          </ScrollView>
        </View>
      ) : null}

      {finished ? (
        <FlatList
          style={styles.feed}
          data={final.slice(0, 10)}
          keyExtractor={(r) => r.riderId}
          ListHeaderComponent={
            <View style={styles.result}>
              <Text style={styles.resultPos}>O teu líder terminou em <Text style={{ color: C.accent }}>{myPos}.º</Text></Text>
              <Pressy onPress={() => onFinish(s.state)} accessibilityLabel="Ver resultado" style={styles.again}><Text style={styles.againText}>Ver resultado</Text></Pressy>
            </View>
          }
          renderItem={({ item }) => {
            const mine = item.riderId === leader.id;
            return (
              <View style={styles.rrow}>
                <Text style={[styles.rpos, NUM, mine && { color: C.accent }]}>{item.position}</Text>
                <Text style={[styles.rname, mine && { color: C.accent, fontWeight: '700' }]} numberOfLines={1}>{nameOf(item.riderId)} <Text style={styles.rteam}>{item.teamId}</Text></Text>
                <Text style={[styles.rtime, NUM]}>{fmtTime(item.timeSec)}</Text>
              </View>
            );
          }}
        />
      ) : (
        <View style={{ flex: 1 }}>
          <View style={styles.feedHead}>
            <View style={styles.modes}>
              {[['importante', 'Importante'], ['tudo', 'Tudo'], ['equipa', 'Equipa'], ['favoritos', 'Favoritos']].map(([id, label]) => (
                <Pressy key={id} onPress={() => setMode(id)} selected={mode === id} accessibilityLabel={`Relato: ${label}`} style={[styles.mode, mode === id && styles.modeOn]}>
                  <Text style={[styles.modeText, mode === id && styles.modeTextOn]}>{label}</Text>
                </Pressy>
              ))}
            </View>
          </View>
          {mode === 'favoritos' ? (
            <FlatList
              style={styles.feed}
              data={favorites}
              keyExtractor={(f) => f.id}
              ListHeaderComponent={<Text style={styles.teamTitle}>Líderes por força</Text>}
              renderItem={({ item: f }) => (
                <View style={styles.rosterRow}>
                  <Text style={[styles.favRank, NUM, f.top && { color: C.accent }]}>{f.rank}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rosterName, f.mine && styles.mineName]} numberOfLines={1}>{f.name}</Text>
                    <Text style={[styles.cause, NUM]} numberOfLines={1}>
                      {f.teamName} · {f.groupIndex === 0 ? 'grupo da frente' : `${f.groupIndex + 1}.º grupo, ${fmtGap(f.gapSec)}`}
                    </Text>
                  </View>
                  {f.top ? <Text style={styles.favTag}>Favorito</Text> : null}
                </View>
              )}
            />
          ) : mode === 'equipa' ? (
            <FlatList
              style={styles.feed}
              data={roster}
              keyExtractor={(r) => r.id}
              ListHeaderComponent={<Text style={styles.teamTitle}>{myTeamName}</Text>}
              renderItem={({ item: r }) => (
                <View style={styles.rosterRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rosterName} numberOfLines={1}>{r.name}</Text>
                    <Text style={[styles.cause, NUM]} numberOfLines={1}>
                      {ROLE[r.role] ?? r.role} · {ORDER[r.order] ?? r.order} · {r.groupIndex === 0 ? 'grupo da frente' : `${r.groupIndex + 1}.º grupo, ${fmtGap(r.gapSec)}`}
                    </Text>
                  </View>
                  <View style={styles.rosterEnergy}>
                    <Text style={[styles.rosterNum, NUM, { color: energyColor(r.energy) }]}>{Math.round(r.energy)}</Text>
                    <Meter value={r.energy / 100} color={energyColor(r.energy)} height={3} />
                  </View>
                </View>
              )}
            />
          ) : (
            <FlatList
              style={styles.feed}
              data={feed}
              keyExtractor={(e) => e.key}
              ListEmptyComponent={<Text style={styles.empty}>{mode === 'importante' ? 'Nada de relevante até agora.' : 'A corrida vai começar.'}</Text>}
              renderItem={({ item, index }) => (
                <FadeIn style={[styles.event, index > 3 && { opacity: 0.6 }]}>
                  <Text style={[styles.eventKm, NUM, { color: item.mine || item.kind === 'momento' ? C.accent : KIND[item.kind] ?? C.muted }]}>{Math.round(item.km)}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.eventText}>
                      {item.name ? <Text style={item.mine ? styles.mineName : styles.rivalName}>{item.name}</Text> : null}
                      {item.name ? ' ' : ''}
                      {item.rest}
                      {item.name && !item.mine ? <Text style={styles.cause}>{`  ${item.teamName}`}</Text> : null}
                    </Text>
                    <Text style={styles.cause}>{item.cause}</Text>
                  </View>
                </FadeIn>
              )}
            />
          )}
        </View>
      )}

      {finished ? null : <OrderBar teamOnly={!!s.state.course.ttt} highlight={paused} player={s.player} onPlayer={(p) => { setPlayer(s, p); bump(); }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, paddingTop: TOP },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: SP.lg, paddingBottom: SP.xs, gap: SP.md },
  race: { fontSize: 14, color: C.muted },
  km: { fontFamily: F.display, fontSize: 28, lineHeight: 30, color: C.text },
  simRow: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: SP.lg },
  simBtn: { minHeight: 32, paddingHorizontal: SP.sm, justifyContent: 'center' },
  simText: { fontSize: 13, color: C.muted, fontWeight: '600' },
  kmTotal: { fontFamily: F.semi, fontSize: 16, color: C.muted },
  progress: { paddingHorizontal: SP.lg, paddingBottom: SP.xs },
  leader: { flexDirection: 'row', alignItems: 'flex-start', gap: SP.md, paddingHorizontal: SP.lg, paddingTop: SP.xs },
  leaderName: { fontFamily: F.display, fontSize: 20, lineHeight: 24, color: C.text },
  sub: { fontSize: 13, color: C.muted, marginTop: 0 },
  energyBox: { alignItems: 'flex-end' },
  energy: { fontFamily: F.display, fontSize: 32, lineHeight: 34 },
  energyBar: { paddingHorizontal: SP.lg, paddingTop: SP.xs },
  groupsScroll: { flexGrow: 0, minHeight: 36, marginTop: 0 },
  groups: { paddingHorizontal: SP.lg, gap: SP.xl, alignItems: 'center' },
  group: { flexDirection: 'row', alignItems: 'baseline', gap: SP.xs, paddingVertical: SP.xs, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  groupMine: { borderBottomColor: C.accent },
  favRank: { width: 24, fontFamily: F.display, fontSize: 20, color: C.muted },
  favTag: { fontSize: 12, fontWeight: '700', color: C.accent },
  groupOpen: { backgroundColor: C.surface ?? C.line },
  groupStar: { fontSize: 13, color: C.muted, maxWidth: 90 },
  groupPanel: { marginHorizontal: SP.lg, marginTop: SP.xs, padding: SP.md, borderRadius: R.md, borderWidth: 1, borderColor: C.line, gap: SP.xs },
  groupPanelTitle: { fontSize: 14, color: C.muted, marginBottom: SP.xs },
  groupRow: { flexDirection: 'row', alignItems: 'baseline', gap: SP.sm, paddingVertical: 2 },
  groupRowName: { fontSize: 15, color: C.text, fontWeight: '600', flexShrink: 1 },
  groupGap: { fontSize: 14, color: C.muted },
  groupN: { fontFamily: F.display, fontSize: 20, color: C.text },
  feedHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SP.lg, paddingTop: SP.xs, paddingBottom: 0, borderTopWidth: 1, borderTopColor: C.line, marginTop: SP.xs },
  feedTitle: { fontFamily: F.display, fontSize: 22, color: C.text },
  modes: { flex: 1, flexDirection: 'row', gap: SP.xs },
  mode: { flex: 1, minHeight: 36, paddingHorizontal: SP.xs, justifyContent: 'center', alignItems: 'center', borderRadius: R.sm },
  modeOn: { backgroundColor: C.surface },
  modeText: { fontSize: 14, color: C.muted },
  modeTextOn: { color: C.text, fontWeight: '700' },
  feed: { flex: 1, paddingHorizontal: SP.lg },
  mineName: { color: C.accent, fontWeight: '700' },
  rivalName: { color: C.text, fontWeight: '600' },
  teamTitle: { fontFamily: F.display, fontSize: 18, color: C.muted, paddingTop: SP.sm },
  rosterRow: { flexDirection: 'row', alignItems: 'center', gap: SP.md, paddingVertical: SP.sm, borderBottomWidth: 1, borderBottomColor: C.line },
  rosterName: { fontSize: 16, color: C.text, fontWeight: '600' },
  rosterEnergy: { width: 56, alignItems: 'flex-end', gap: 4 },
  rosterNum: { fontFamily: F.display, fontSize: 22, lineHeight: 24 },
  empty: { color: C.muted, paddingVertical: SP.lg, fontSize: 15 },
  event: { flexDirection: 'row', gap: SP.md, paddingVertical: SP.sm },
  eventKm: { width: 38, fontFamily: F.display, fontSize: 22, lineHeight: 24, textAlign: 'right' },
  eventText: { fontSize: 15, color: C.text, lineHeight: 21 },
  cause: { fontSize: 13, color: C.muted, marginTop: 1, lineHeight: 18 },
  result: { paddingVertical: SP.lg, gap: SP.md },
  resultPos: { fontFamily: F.display, fontSize: 34, color: C.text },
  again: { minHeight: 48, borderRadius: R.md, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  againText: { fontSize: 16, fontWeight: '700', color: C.onAccent },
  rrow: { flexDirection: 'row', alignItems: 'baseline', gap: SP.md, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: C.line },
  rpos: { width: 26, fontFamily: F.display, fontSize: 20, color: C.muted },
  rname: { flex: 1, fontSize: 16, color: C.text },
  rteam: { fontSize: 13, color: C.muted },
  rtime: { fontSize: 15, color: C.muted },
});
