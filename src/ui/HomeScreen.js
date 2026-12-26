import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Button, TOP } from './layout';
import { C, SP, F } from './theme';

// Decisões de design (ui-ux-pro-max + taste-skill): ecrã de abertura só com o nome, uma frase e duas ações grandes;
// sem ilustrações nem cartões. A ação principal é "Continuar" quando há jogo; senão "Novo jogo". Texto claro em português.
export default function HomeScreen({ summary, outdated, count, onContinue, onNew, onSaves }) {
  return (
    <View style={styles.root}>
      <View style={styles.top}>
        <Text style={styles.title} accessibilityRole="header">Pedal Manager</Text>
        <Text style={styles.lead}>Gere a equipa, escolhe as ordens e decide as clássicas.</Text>
      </View>
      <View style={styles.actions}>
        {summary ? <Text style={styles.summary}>{summary}</Text> : null}
        {outdated ? <Text style={styles.summary}>O jogo gravado é de uma versão antiga e não pode ser continuado. Começa um novo jogo.</Text> : null}
        {summary ? <Button label="Continuar" onPress={onContinue} /> : null}
        <Button label="Novo jogo" onPress={onNew} secondary={!!summary} />
        {count > 1 ? <Button label={`Jogos gravados (${count})`} onPress={onSaves} secondary /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, paddingTop: TOP, paddingHorizontal: SP.lg, paddingBottom: SP.xl, justifyContent: 'space-between' },
  top: { paddingTop: SP.xl * 2, gap: SP.md },
  title: { fontFamily: F.display, fontSize: 56, lineHeight: 56, color: C.text },
  lead: { fontSize: 17, lineHeight: 24, color: C.muted, maxWidth: 320 },
  actions: { gap: SP.md, paddingBottom: SP.lg },
  summary: { fontSize: 15, color: C.muted },
});
