import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Screen, Section, Button, Notice } from './layout';
import { C, R, SP, NUM, F } from './theme';

const fmt = (v) => `${v.toFixed(1).replace('.', ',')} M€`;
const EFFECT = { basico: 'Treina a 70 % e recupera mais devagar', normal: 'Treino e recuperação normais', intensivo: 'Treina a 140 % e recupera mais depressa' };

// Pré-época: escolhe o nível de treino. O que sobra do orçamento é a reserva para o mercado. Valores de jogo (estimativas).
export default function PreseasonScreen({ model, onStart, onMarket }) {
  const [level, setLevel] = useState(model.levels.find((l) => l.id === model.selected && l.affordable)?.id ?? 'basico');
  const chosen = model.levels.find((l) => l.id === level);
  return (
    <Screen
      title={`Época ${model.season}`}
      subtitle={`Pré-época · ${model.teamName}`}
      footer={
        <>
          <Button label="Começar época" onPress={() => onStart(level)} disabled={!model.canStart} />
          <Button label={model.pendingCount ? `Mercado (${model.pendingCount} ${model.pendingCount === 1 ? 'movimento' : 'movimentos'})` : 'Mercado'} onPress={onMarket} secondary />
        </>
      }
    >
      {model.lastSeason ? (
        <Notice>
          Época anterior: {model.lastSeason.count} de 2 objetivos cumpridos. Reputação {model.lastSeason.reputationBefore} → {model.lastSeason.reputationAfter}; orçamento {fmt(model.lastSeason.budgetBefore)} → {fmt(model.lastSeason.budgetAfter)}.
        </Notice>
      ) : null}
      {model.problems.length ? <Notice>{model.problems.join(' ')} Usa o mercado para corrigir.</Notice> : null}
      <Section title="Orçamento (valores de jogo)">
        <Line label="Orçamento do patrocinador" value={fmt(model.budget)} />
        <Line label="Reserva transitada" value={fmt(model.reserve)} />
        <Line label="Salários" value={`− ${fmt(model.payroll)}`} />
        <Line label="Treino" value={`− ${fmt(chosen.cost)}`} />
        <Line label="Reserva prevista" value={fmt(Math.max(0, chosen.remaining))} strong />
        {chosen.remaining < 0 ? <Text style={styles.note}>O patrocinador cobre o défice.</Text> : null}
      </Section>
      <Section title="Nível de treino">
        {model.levels.map((l) => (
          <Pressable
            key={l.id}
            style={[styles.level, level === l.id && styles.levelOn, !l.affordable && { opacity: 0.4 }]}
            onPress={() => l.affordable && setLevel(l.id)}
            accessibilityRole="radio"
            accessibilityState={{ selected: level === l.id, disabled: !l.affordable }}
            accessibilityLabel={`${l.label}, custo ${fmt(l.cost)}`}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.levelName, level === l.id && { color: C.accent }]}>{l.label}</Text>
              <Text style={styles.sub}>{EFFECT[l.id]}</Text>
            </View>
            <Text style={[styles.cost, NUM]}>{fmt(l.cost)}</Text>
          </Pressable>
        ))}
      </Section>
      <Section title="Objetivos do patrocinador">
        {model.objectives.map((o) => <Text key={o.text} style={styles.obj}>• {o.text}</Text>)}
        <Text style={styles.note}>Reputação atual: {model.reputation}. Cumprir os dois dá mais orçamento; falhar muito pode custar-te o lugar.</Text>
      </Section>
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
  line: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: SP.xs },
  lineLabel: { fontSize: 15, color: C.muted },
  lineValue: { fontFamily: F.semi, fontSize: 18, color: C.text },
  level: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: SP.md, borderRadius: R.md, borderWidth: 1, borderColor: C.line, marginBottom: SP.sm },
  levelOn: { borderColor: C.accent, backgroundColor: C.surface },
  levelName: { fontFamily: F.display, fontSize: 22, color: C.text },
  sub: { fontSize: 13, color: C.muted },
  cost: { fontFamily: F.semi, fontSize: 18, color: C.text },
  obj: { fontSize: 15, color: C.text, lineHeight: 22 },
  note: { fontSize: 13, color: C.muted, marginTop: SP.xs },
});
