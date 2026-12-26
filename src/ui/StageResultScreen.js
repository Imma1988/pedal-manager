import React from 'react';
import { Text, StyleSheet } from 'react-native';
import { FadeIn } from './kit';
import { Screen, Section, Row, Button, Notice } from './layout';
import { fmtTime } from './format';
import { C, NUM } from './theme';

// Resultado de uma etapa e a geral nesse momento. A geral mostra o top 10 e a tua melhor posição.
export default function StageResultScreen({ model, saveFailed, onNext }) {
  const gap = (r) => (r.position === 1 ? fmtTime(r.timeSec) : `+${fmtTime(r.gapSec)}`);
  return (
    <Screen
      title={`Etapa ${model.stageNo} de ${model.stageCount}`}
      subtitle={`${model.raceName} · ${model.stageName}`}
      footer={<Button label={model.isLast ? 'Ver resultado final' : 'Continuar'} onPress={onNext} />}
    >
      {saveFailed ? <Notice>Não foi possível guardar o jogo. Podes continuar, mas o progresso pode perder-se se fechares a app.</Notice> : null}
      {model.ttt ? <Text style={styles.note}>Contrarrelógio por equipas: cada equipa conta o tempo do seu 4.º ciclista (estimativa de jogo).</Text> : null}
      <Section title="Etapa">
        {model.top10.map((r, i) => (
          <FadeIn key={r.position} delay={i * 35}>
            <Row rank={r.position} name={r.name} sub={`${r.teamName} · ${gap(r)}`} value={r.points || ''} mine={r.mine} />
          </FadeIn>
        ))}
        {model.myStage && model.myStage.position > 10 ? <Row rank={model.myStage.position} name={model.myStage.name} sub={gap(model.myStage)} value="" mine /> : null}
      </Section>
      <Section title="Classificação geral">
        {model.general.map((r) => (
          <Row key={r.position} rank={r.position} name={r.name} sub={`${r.teamName} · ${r.position === 1 ? fmtTime(r.timeSec) : `+${fmtTime(r.gapSec)}`}`} value="" mine={r.mine} />
        ))}
        {model.myGeneral && model.myGeneral.position > 10 ? <Row rank={model.myGeneral.position} name={model.myGeneral.name} sub={`+${fmtTime(model.myGeneral.gapSec)}`} value="" mine /> : null}
      </Section>
      {model.injured.length > 0 ? (
        <Section title="Abandonos">
          {model.injured.map((n) => <Text key={n} style={styles.hurt}>{n} abandona a volta (lesão)</Text>)}
        </Section>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: 13, color: C.muted },
  hurt: { fontSize: 15, color: C.bad, paddingVertical: 2 },
});
