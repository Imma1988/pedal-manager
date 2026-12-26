import React from 'react';
import { Screen, Section, Row, TextButton } from './layout';

// Classificações completas: 10 equipas e os 20 melhores ciclistas.
export default function StandingsScreen({ model, season, onBack }) {
  return (
    <Screen title="Classificações" subtitle={`Época ${season}`} right={onBack ? <TextButton label="Voltar" onPress={onBack} /> : null}>
      <Section title="Equipas">
        {model.teams.map((t) => <Row key={t.rank} rank={t.rank} name={t.name} value={t.points} mine={t.mine} />)}
      </Section>
      <Section title="Ciclistas (top 20)">
        {model.riders.map((r) => <Row key={r.rank} rank={r.rank} name={r.name} sub={r.teamName} value={r.points} mine={r.mine} />)}
      </Section>
    </Screen>
  );
}
