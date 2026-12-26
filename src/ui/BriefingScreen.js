import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Profile from './Profile';
import { Screen, Section, Row, TextButton } from './layout';
import { C, SP, NUM, F } from './theme';

const KIND = { plana: 'plana', colinas: 'colinas', montanha: 'montanha', cre: 'contrarrelógio por equipas' };

// Consulta a partir do painel (sem botões de avanço):  o que a prova tem (km, subidas, pavé), onde costuma decidir-se (momentos-chave) e os favoritos rivais.
export default function BriefingScreen({ model, onBack, onStartList }) {
  const { facts } = model;
  const stats = [
    [`${model.km}`, 'km'],
    ...(facts.climbs > 0 ? [[`${facts.climbs}`, facts.climbs === 1 ? 'subida' : 'subidas']] : []),
    ...(facts.paveKm > 0 ? [[`${facts.paveKm}`, `km de pavé/terra em ${facts.paveSectors} ${facts.paveSectors === 1 ? 'sector' : 'sectores'}`]] : []),
  ];
  return (
    <Screen
      title={model.name}
      subtitle={`${model.dateLabel} · Prova ${model.index + 1} de ${model.total}`}
      right={<TextButton label="Voltar" onPress={onBack} />}
    >
      {model.stageRace ? (
        <Section title="As 8 etapas">
          {model.stageRace.stages.map((st) => (
            <View key={st.index} style={styles.moment}>
              <Text style={[styles.momentKm, NUM, st.index === model.stageRace.index && { color: C.accent }]}>{st.index + 1}</Text>
              <Text style={[styles.momentText, st.done && { color: C.muted }]}>{st.name} · {st.km} km · {KIND[st.kind]}{st.done ? ' ✓' : ''}</Text>
            </View>
          ))}
          <Text style={styles.note}>Os mesmos 7 ciclistas correm a volta toda; a geral soma os tempos. Quem se lesiona abandona.</Text>
        </Section>
      ) : null}
      <Section title="O percurso">
        <View style={styles.stats}>
          {stats.map(([n, label]) => (
            <View key={label} style={styles.stat}>
              <Text style={[styles.statNum, NUM]}>{n}</Text>
              <Text style={styles.statLabel}>{label}</Text>
            </View>
          ))}
        </View>
        <Profile course={model.course} km={0} groups={[]} myGroupIndex={-1} />
        <Text style={styles.note}>{model.dataNote}</Text>
      </Section>
      <Section title="Onde se decide">
        {model.moments.map((m) => (
          <View key={m.km} style={styles.moment}>
            <Text style={[styles.momentKm, NUM]}>km {m.km}</Text>
            <Text style={styles.momentText}>{m.text}</Text>
          </View>
        ))}
        <Text style={styles.note}>A corrida pára nestes pontos para dares ordens.</Text>
      </Section>
      <Section title="Quem corre">
        <TextButton label="Ver equipas e corredores ›" onPress={onStartList} />
      </Section>
      <Section title="Favoritos rivais">
        {model.favourites.map((f, i) => <Row key={f.name + i} rank={i + 1} name={f.name} sub={f.teamName} value="" />)}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: SP.lg, marginBottom: SP.sm },
  stat: { minWidth: 70 },
  statNum: { fontFamily: F.display, fontSize: 30, lineHeight: 32, color: C.text },
  statLabel: { fontSize: 13, color: C.muted },
  moment: { flexDirection: 'row', gap: SP.md, paddingVertical: SP.sm },
  momentKm: { width: 64, fontFamily: F.semi, fontSize: 16, color: C.accent },
  momentText: { flex: 1, fontSize: 15, color: C.text, lineHeight: 20 },
  note: { fontSize: 13, color: C.muted, marginTop: SP.xs },
});
