import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Screen, Button, TextButton, Notice } from './layout';
import { Pressy } from './kit';
import { C, R, SP, NUM, F } from './theme';

const fmt = (v) => `${v.toFixed(1).replace('.', ',')} M€`;

// Escolha da equipa ao começar um jogo novo. As equipas vêm por força (a 1.ª é a mais forte): mais força e mais orçamento, mas objetivos mais exigentes.
export default function TeamSelectScreen({ model, onChoose, onBack }) {
  const [id, setId] = useState(model[0].id);
  const chosen = model.find((t) => t.id === id);
  return (
    <Screen
      title="Escolhe a equipa"
      subtitle="Novo jogo"
      right={<TextButton label="Voltar" onPress={onBack} />}
      footer={<Button label={`Gerir ${chosen.name}`} onPress={() => onChoose(id)} />}
    >
      <Notice>As equipas mais fortes têm mais orçamento e favoritos, mas o patrocinador pede mais. Com uma equipa fraca ganhar é mais difícil e os objetivos são mais fáceis.</Notice>
      {model.map((t) => (
        <Pressy key={t.id} onPress={() => setId(t.id)} selected={id === t.id} accessibilityLabel={`${t.name}, ${t.rank}.ª em força, orçamento ${fmt(t.budget)}`} style={[styles.row, id === t.id && styles.rowOn]}>
          <Text style={[styles.rank, NUM, id === t.id && { color: C.accent }]}>{t.rank}</Text>
          <View style={{ flex: 1 }}>
            <Text style={[styles.name, id === t.id && { color: C.accent }]} numberOfLines={1}>{t.name}</Text>
            <Text style={[styles.sub, NUM]}>Força {t.strength.toFixed(1).replace('.', ',')} · Orçamento {fmt(t.budget)} · Reserva {fmt(t.reserve)}</Text>
            <Text style={styles.sub} numberOfLines={2}>{t.stars.join(' · ')}</Text>
          </View>
        </Pressy>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: SP.md, minHeight: 72, paddingVertical: SP.sm, paddingHorizontal: SP.sm, borderRadius: R.md, borderWidth: 1, borderColor: 'transparent', borderBottomColor: C.line },
  rowOn: { borderColor: C.accent },
  rank: { width: 28, fontFamily: F.display, fontSize: 24, color: C.muted },
  name: { fontSize: 16, color: C.text, fontWeight: '700' },
  sub: { fontSize: 13, color: C.muted, marginTop: 1 },
});
