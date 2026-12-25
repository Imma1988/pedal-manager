import React from 'react';
import { Text, StyleSheet } from 'react-native';
import { Screen, Section, Row, Button } from './layout';
import { C, F } from './theme';

// Decisões de design: balanço curto (campeão, a minha posição) e classificação completa; uma só ação, "Nova época".
export default function SeasonEndScreen({ model, onNewSeason, onMenu }) {
  const ordinal = `${model.myRank}.º`;
  return (
    <Screen
      title={`Época ${model.season} terminada`}
      subtitle={`Campeã: ${model.champion.name} (${model.champion.points} pts)`}
      footer={
        <>
          <Button label="Nova época" onPress={onNewSeason} />
          <Button label="Menu" onPress={onMenu} secondary />
        </>
      }
    >
      <Text style={styles.mine}>A tua equipa terminou em {ordinal}, com {model.myPoints} pontos.</Text>
      <Section title="Classificação de equipas">
        {model.teamTable.map((t) => <Row key={t.rank} rank={t.rank} name={t.name} value={t.points} mine={t.mine} />)}
      </Section>
      <Section title="Melhores ciclistas">
        {model.riderTop.map((r) => <Row key={r.rank} rank={r.rank} name={r.name} sub={`${r.teamName} · ${r.wins} ${r.wins === 1 ? 'vitória' : 'vitórias'}`} value={r.points} />)}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  mine: { fontFamily: F.semi, fontSize: 22, lineHeight: 26, color: C.accent },
});
