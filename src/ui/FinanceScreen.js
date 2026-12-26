import React from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { Screen, Section, TextButton } from './layout';
import { C, SP, NUM, F } from './theme';

const fmt = (v) => `${v.toFixed(1).replace('.', ',')} M€`;

// Objetivos e finanças: orçamento, reserva, salários, objetivos escolhidos com progresso e prémio, balanço da época anterior.
export default function FinanceScreen({ model, season, onBack }) {
  return (
    <Screen title="Objetivos e finanças" subtitle={`Época ${season}`} right={onBack ? <TextButton label="Voltar" onPress={onBack} /> : null}>
      <Section title="Objetivos do patrocinador">
        {model.objectives.map((o) => (
          <View key={o.text} style={styles.obj}>
            <Text style={styles.objText}>{o.met ? <Text style={{ color: C.good, fontWeight: '700' }} accessibilityLabel="cumprido">✓ </Text> : null}{o.text}</Text>
            <Text style={[styles.level, NUM]}>{o.levelLabel}{model.preseason ? '' : ` · ${o.progress}`}</Text>
            <Text style={styles.reward}>{o.reward}</Text>
          </View>
        ))}
        <Text style={styles.note}>Reputação atual: {model.reputation}. Os objetivos escolhem-se na pré-época.</Text>
      </Section>
      <Section title="Contas (valores de jogo)">
        <Line label="Orçamento do patrocinador" value={fmt(model.budget)} />
        <Line label="Reserva" value={fmt(model.reserve)} />
        <Line label="Salários" value={`− ${fmt(model.payroll)}`} />
        <Line label="Treino" value={model.training} />
        {model.preseason ? <Line label="Disponível para o mercado" value={fmt(model.available)} strong /> : null}
      </Section>
      {model.lastSeason ? (
        <Section title="Época anterior">
          <Text style={styles.note}>
            {model.lastSeason.count} de 2 objetivos cumpridos. Reputação {model.lastSeason.reputationBefore} → {model.lastSeason.reputationAfter}; orçamento {fmt(model.lastSeason.budgetBefore)} → {fmt(model.lastSeason.budgetAfter)}.
          </Text>
        </Section>
      ) : null}
    </Screen>
  );
}

function Line({ label, value, strong }) {
  return (
    <View style={styles.line}>
      <Text style={[styles.lineLabel, strong && { color: C.text, fontWeight: '700' }]}>{label}</Text>
      <Text style={[styles.lineValue, NUM, strong && { color: C.accent }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  obj: { paddingVertical: SP.sm, borderBottomWidth: 1, borderBottomColor: C.line, gap: 2 },
  objText: { fontSize: 16, color: C.text, fontWeight: '600' },
  level: { fontSize: 14, color: C.accent },
  reward: { fontSize: 13, color: C.muted, lineHeight: 18 },
  note: { fontSize: 13, color: C.muted, marginTop: SP.xs },
  line: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: SP.xs },
  lineLabel: { fontSize: 15, color: C.muted },
  lineValue: { fontFamily: F.semi, fontSize: 18, color: C.text },
});
