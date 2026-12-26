import React from 'react';
import { Text, StyleSheet } from 'react-native';
import { FadeIn } from './kit';
import { Screen, Section, Row, Button, Notice } from './layout';
import { fmtTime } from './format';
import { C, NUM } from './theme';

// Decisões de design: o resultado começa pelo que o jogador quer saber (o vencedor e onde ficou a sua equipa),
// depois o top 10 com os pontos. Se a gravação falhou, aviso visível mas sem bloquear.
export default function ResultScreen({ model, saveFailed, last, onContinue }) {
  return (
    <Screen
      title={model.raceName}
      subtitle={model.isTour ? `Classificação geral · ${model.km} km · vencedor em ${fmtTime(model.winnerTimeSec)}` : `Vencedor em ${fmtTime(model.winnerTimeSec)} · ${model.km} km`}
      footer={<Button label={last ? 'Ver balanço da época' : 'Continuar'} onPress={onContinue} />}
    >
      {saveFailed ? <Notice>Não foi possível guardar o jogo. Podes continuar, mas o progresso desta prova pode perder-se se fechares a app.</Notice> : null}
      <Section title="Top 10">
        {model.top10.map((r, i) => (
          <FadeIn key={r.position} delay={i * 45}>
          <Row rank={r.position} name={r.name} sub={`${r.teamName} · ${r.position === 1 ? fmtTime(r.timeSec) : `+${fmtTime(r.timeSec - model.winnerTimeSec)}`}`} value={r.points || ''} mine={r.mine} />
          </FadeIn>
        ))}
      </Section>
      {model.progress.injuries.length > 0 ? (
        <Section title="Lesões">
          {model.progress.injuries.map((x) => <Text key={x.name} style={styles.hurt}>{x.name}: {x.races} {x.races === 1 ? 'prova' : 'provas'} de paragem</Text>)}
        </Section>
      ) : null}
      {model.progress.gains.length > 0 ? (
        <Section title="Evolução">
          {model.progress.gains.map((x) => <Text key={x.name + x.attrLabel + x.to} style={[styles.gain, NUM]}>{x.name}: {x.attrLabel} {x.from} → {x.to}</Text>)}
        </Section>
      ) : null}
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
  hurt: { fontSize: 15, color: C.bad, paddingVertical: 2 },
  gain: { fontSize: 15, color: C.good, paddingVertical: 2 },
});
