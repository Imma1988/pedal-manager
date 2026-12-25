import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Screen, Section, Notice } from './layout';
import { Pressy } from './kit';
import { C, R, SP, NUM, F } from './theme';

// Depois do despedimento: três propostas de outras equipas. Tocar numa escolhe-a.
export default function OffersScreen({ model, onAccept }) {
  return (
    <Screen title="Foste despedido" subtitle={`Reputação ${model.reputation}`}>
      <Notice>O patrocinador perdeu a confiança. Há equipas interessadas no teu trabalho; escolhe uma e começa de novo.</Notice>
      <Section title="Propostas">
        {model.offers.map((o) => (
          <Pressy key={o.teamId} onPress={() => onAccept(o.teamId)} accessibilityLabel={`Aceitar proposta de ${o.name}`} style={styles.offer}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{o.name}</Text>
              <Text style={styles.sub}>{o.note} · {o.rank}.ª na força</Text>
            </View>
            <Text style={[styles.budget, NUM]}>{o.budget.toFixed(1).replace('.', ',')} M€</Text>
          </Pressy>
        ))}
        <Text style={styles.sub}>Valores de jogo (estimativas).</Text>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  offer: { flexDirection: 'row', alignItems: 'center', minHeight: 64, padding: SP.md, borderRadius: R.md, borderWidth: 1, borderColor: C.line, marginBottom: SP.sm },
  name: { fontFamily: F.display, fontSize: 24, color: C.text },
  sub: { fontSize: 13, color: C.muted },
  budget: { fontFamily: F.semi, fontSize: 20, color: C.accent },
});
