import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Profile from './Profile';
import { Screen, Section, Row, Button, TextButton } from './layout';
import { C, SP, NUM, F } from './theme';

// Decisões de design: o painel responde a "o que faço a seguir?" (prova + botão fixo em baixo) e "como estou?" (linha da equipa
// e duas tabelas curtas). Tabelas em linhas com números tabulares, a minha equipa a amarelo; sem cartões repetidos.
export default function DashboardScreen({ model, onPlay, onSeasonEnd, onMenu }) {
  const { nextRace, myTeam } = model;
  return (
    <Screen
      title={myTeam.name}
      subtitle={myTeam.points > 0 ? `Época ${model.season} · ${myTeam.rank}.º lugar · ${myTeam.points} pts` : `Época ${model.season} · ainda sem pontos`}
      right={<TextButton label="Menu" onPress={onMenu} />}
      footer={nextRace ? <Button label="Jogar corrida" onPress={onPlay} /> : <Button label="Ver balanço da época" onPress={onSeasonEnd} />}
    >
      {nextRace ? (
        <Section title={`Próxima prova (${nextRace.index + 1} de ${nextRace.total})`}>
          <Text style={styles.race}>{nextRace.name}</Text>
          <Text style={[styles.meta, NUM]}>{nextRace.km} km</Text>
          <Profile course={nextRace.course} km={0} groups={[]} myGroupIndex={-1} />
        </Section>
      ) : (
        <Section title="Época terminada">
          <Text style={styles.meta}>Todas as provas foram corridas.</Text>
        </Section>
      )}
      <Section title="Equipas">
        {model.teamTable.map((t) => <Row key={t.teamId} rank={t.rank} name={t.name} value={t.points} mine={t.mine} />)}
      </Section>
      <Section title="Ciclistas">
        {model.riderTable.map((r) => <Row key={r.rank} rank={r.rank} name={r.name} sub={r.teamName} value={r.points} mine={r.mine} />)}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  race: { fontFamily: F.display, fontSize: 30, lineHeight: 32, color: C.text },
  meta: { fontSize: 15, color: C.muted, marginBottom: SP.sm },
});
