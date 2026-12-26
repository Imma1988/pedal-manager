import React from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { Screen, TextButton } from './layout';
import { C, SP, NUM, F } from './theme';

// Calendário da época: estado de cada prova, vencedor e o teu melhor resultado.
export default function CalendarScreen({ model, season, onBack }) {
  return (
    <Screen title="Calendário" subtitle={`Época ${season}`} right={onBack ? <TextButton label="Voltar" onPress={onBack} /> : null}>
      {model.map((c, i) => (
        <React.Fragment key={c.index}>
        {i === 0 || model[i - 1].month !== c.month ? <Text style={styles.month}>{c.month}{c.month.startsWith('agosto') ? ' · janela de mercado 1–15 ago' : ''}</Text> : null}
        <View style={styles.row} accessibilityLabel={`${c.name}, ${c.done ? 'corrida' : c.next ? 'próxima' : 'por correr'}`}>
          <Text style={[styles.idx, NUM, c.next && { color: C.accent }]}>{c.index + 1}</Text>
          <View style={{ flex: 1 }}>
            <Text style={[styles.name, c.next && { color: C.accent }]} numberOfLines={1}>{c.name}</Text>
            <Text style={[styles.sub, NUM]}>
              {c.dateLabel} · {c.km} km{c.stageNote ? ` · ${c.stageNote}` : ''} · {c.done ? `Vencedor: ${c.winner ?? '—'}` : c.next ? 'Próxima prova' : 'Por correr'}
            </Text>
          </View>
          {c.done ? <Text style={[styles.best, NUM]}>{c.myBest ? `${c.myBest}.º` : '—'}</Text> : null}
        </View>
        </React.Fragment>
      ))}
      <Text style={styles.note}>À direita: o teu melhor resultado em cada prova. Mercado: pré-época (inverno) e 1–15 de agosto (verão, no máximo 2 movimentos).</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: SP.md, minHeight: 56, paddingVertical: SP.sm, borderBottomWidth: 1, borderBottomColor: C.line },
  idx: { width: 24, fontFamily: F.display, fontSize: 20, color: C.muted },
  name: { fontSize: 16, color: C.text, fontWeight: '600' },
  sub: { fontSize: 13, color: C.muted, marginTop: 1 },
  best: { fontFamily: F.display, fontSize: 22, color: C.text },
  month: { fontFamily: F.display, fontSize: 16, color: C.accent, marginTop: SP.md, textTransform: 'capitalize' },
  note: { fontSize: 12, color: C.muted },
});
