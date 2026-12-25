import React from 'react';
import { Text, StyleSheet } from 'react-native';
import { Screen, Section, Row, Button, Notice } from './layout';
import { fmtTime } from './format';
import { C, NUM } from './theme';

// Decisões de design: o resultado começa pelo que o jogador quer saber (o vencedor e onde ficou a sua equipa),
// depois o top 10 com os pontos. Se a gravação falhou, aviso visível mas sem bloquear.
export default function ResultScreen({ model, saveFailed, last, onContinue }) {
  return (
    <Screen
      title={model.raceName}
      subtitle={`Vencedor em ${fmtTime(model.winnerTimeSec)} · ${model.km} km`}
      footer={<Button label={last ? 'Ver balanço da época' : 'Continuar'} onPress={onContinue} />}
    >
      {saveFailed ? <Notice>Não foi possível guardar o jogo. Podes continuar, mas o progresso desta prova pode perder-se se fechares a app.</Notice> : null}
      <Section title="Top 10">
        {model.top10.map((r) => (
          <Row key={r.position} rank={r.position} name={r.name} sub={`${r.teamName} · ${r.position === 1 ? fmtTime(r.timeSec) : `+${fmtTime(r.timeSec - model.winnerTimeSec)}`}`} value={r.points || ''} mine={r.mine} />
        ))}
      </Section>
      <Section title="A tua equipa">
        {model.mine.map((r) => (
          <Row key={r.position} rank={r.position} name={r.name} sub={r.position === 1 ? 'Vencedor' : `+${fmtTime(r.gapSec)}`} value={r.points || ''} mine />
        ))}
        <Text style={[styles.note, NUM]}>Pontos: 1.º 25, 2.º 20, 3.º 16 … 10.º 1.</Text>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: 13, color: C.muted, paddingTop: 8 },
});
