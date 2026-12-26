import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Screen, Section, Button, TextButton } from './layout';
import { Meter } from './kit';
import { C, R, SP, NUM, F } from './theme';
import { energyColor } from './format';

// Convocatória: 7 ciclistas e um líder. Tocar escolhe ou retira; "Líder" marca o líder; "Sugestão" repõe a escolha automática.
// Abre a partir do painel e "Confirmar" volta ao painel com a escolha guardada.
export default function LineupScreen({ model, onToggle, onLeader, onSuggest, onConfirm, onBack }) {
  return (
    <Screen
      title="Convocatória"
      subtitle={model.raceName}
      right={<TextButton label="Voltar" onPress={onBack} />}
      footer={
        <>
          <Text style={[styles.count, NUM]} accessibilityLiveRegion="polite">
            {model.chosen}/{model.size} escolhidos{model.leaderId ? '' : ' · falta marcar o líder'}
          </Text>
          <Button label="Confirmar convocatória" onPress={onConfirm} disabled={!model.canStart} />
          <TextButton label="Repor a sugestão" onPress={onSuggest} />
        </>
      }
    >
      <View style={styles.legend} accessibilityLabel="Legenda: barra da esquerda é a forma, barra da direita é a frescura">
        <View style={styles.legendItem}><View style={[styles.swatch, { backgroundColor: C.info }]} /><Text style={styles.note}>Forma (esq.)</Text></View>
        <View style={styles.legendItem}><View style={[styles.swatch, { backgroundColor: C.good }]} /><Text style={styles.note}>Frescura (dta.; verde fresco, vermelho cansado)</Text></View>
      </View>
      {model.groups.map((g) => (
        <Section key={g.type} title={g.label}>
          {g.riders.map((r) => (
            <View key={r.id} style={[styles.row, r.selected && styles.rowOn, !r.selectable && { opacity: 0.5 }]}>
              <Pressable
                style={styles.main}
                onPress={() => r.selectable && onToggle(r.id)}
                onLongPress={() => r.selectable && onLeader(r.id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: r.selected, disabled: !r.selectable }}
                accessibilityLabel={`${r.name}, ${r.selected ? 'escolhido' : 'não escolhido'}`}
              >
                <View style={[styles.box, r.selected && styles.boxOn]}>{r.selected ? <Text style={styles.tick}>✓</Text> : null}</View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, r.leader && styles.leader]} numberOfLines={1}>{r.name}</Text>
                  <Text style={[styles.sub, !r.selectable && { color: C.bad }]} numberOfLines={1}>{r.nat} · {r.born}{!r.selectable ? ` · lesionado (${r.injured} ${r.injured === 1 ? 'prova' : 'provas'})` : ''}</Text>
                  <View style={styles.meters}>
                    <View style={{ flex: 1 }}><Meter value={r.forma / 100} color={C.info} /></View>
                    <View style={{ flex: 1 }}><Meter value={1 - r.fadiga / 100} color={energyColor(100 - r.fadiga)} /></View>
                  </View>
                </View>
              </Pressable>
              <Pressable
                style={[styles.lead, r.leader && styles.leadOn]}
                onPress={() => r.selectable && onLeader(r.id)}
                disabled={!r.selectable}
                accessibilityRole="button"
                accessibilityLabel={`Marcar ${r.name} como líder`}
              >
                <Text style={[styles.leadText, r.leader && { color: C.onAccent }]}>Líder</Text>
              </Pressable>
            </View>
          ))}
        </Section>
      ))}
      <Text style={styles.note}>Toque longo num ciclista também o marca como líder.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 64, borderBottomWidth: 1, borderBottomColor: C.line, borderRadius: R.sm },
  rowOn: { backgroundColor: C.surface },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: SP.md, paddingVertical: SP.sm, paddingHorizontal: SP.sm, minHeight: 64 },
  box: { width: 28, height: 28, borderRadius: R.sm, borderWidth: 2, borderColor: C.muted, alignItems: 'center', justifyContent: 'center' },
  boxOn: { borderColor: C.accent, backgroundColor: C.accent },
  tick: { color: C.onAccent, fontWeight: '800', fontSize: 15, lineHeight: 18 },
  name: { fontSize: 16, color: C.text, fontWeight: '600' },
  leader: { color: C.accent },
  sub: { fontSize: 12, color: C.muted },
  meters: { flexDirection: 'row', gap: SP.sm, marginTop: 4 },
  lead: { minWidth: 56, minHeight: 48, marginRight: SP.xs, borderRadius: R.md, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  leadOn: { backgroundColor: C.accent, borderColor: C.accent },
  leadText: { fontFamily: F.semi, fontSize: 16, color: C.muted },
  count: { fontSize: 15, color: C.muted, textAlign: 'center' },
  note: { fontSize: 13, color: C.muted },
  legend: { gap: SP.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: SP.sm },
  swatch: { width: 14, height: 6, borderRadius: 3 },
});
