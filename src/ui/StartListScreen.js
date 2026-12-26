import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Screen, Section, TextButton } from './layout';
import { C, SP, NUM } from './theme';

// Lista de partida: as 10 equipas e os 7 ciclistas de cada uma. A tua aparece primeiro (a sugestão, até escolheres).
export default function StartListScreen({ model, onBack }) {
  return (
    <Screen title="Equipas e corredores" subtitle={model.name} right={<TextButton label="Voltar" onPress={onBack} />}>
      <Text style={styles.note}>As rivais mostram a convocatória provável. Os papéis podem mudar com a forma do dia.</Text>
      {model.teams.map((t) => (
        <Section key={t.id} title={`${t.mine ? 'A tua equipa · ' : ''}${t.name}`}>
          {t.riders.map((r) => (
            <View key={r.id} style={styles.row}>
              <Text style={[styles.role, r.role === 'lider' && { color: C.accent }]}>{r.roleLabel}</Text>
              <Text style={styles.name} numberOfLines={1}>{r.name}</Text>
              <Text style={[styles.meta, NUM]}>{r.typeLabel} · {r.ovr}</Text>
            </View>
          ))}
        </Section>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: 13, color: C.muted, marginBottom: SP.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: SP.sm, minHeight: 32 },
  role: { width: 72, fontSize: 12, color: C.muted },
  name: { flex: 1, fontSize: 15, color: C.text },
  meta: { fontSize: 13, color: C.muted },
});
