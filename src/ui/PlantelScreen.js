import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Screen, Section, Button, TextButton } from './layout';
import { C, R, SP, NUM, F } from './theme';

const ATTR_LABEL = { montanha: 'Montanha', contrarrelogio: 'Contrarrelógio', sprint: 'Sprint', classicas: 'Clássicas', resistencia: 'Resistência', descida: 'Descida' };
const SHORT = { montanha: 'MON', contrarrelogio: 'CRL', sprint: 'SPR', classicas: 'CLA', resistencia: 'RES', descida: 'DES' };

// Plantel: idade, atributos e foco de treino de cada ciclista. Tocar abre as opções de foco; "Tudo automático" repõe o automático.
export default function PlantelScreen({ model, onFocus, onAllAuto, onBack }) {
  const [open, setOpen] = useState(null);
  return (
    <Screen
      title="Plantel"
      subtitle="Treino"
      right={onBack ? <TextButton label="Voltar" onPress={onBack} /> : null}
      footer={<Button label="Tudo automático" onPress={onAllAuto} secondary />}
    >
      {model.groups.map((g) => (
        <Section key={g.type} title={g.label}>
          {g.riders.map((r) => (
            <View key={r.id} style={styles.item}>
              <Pressable
                style={styles.row}
                onPress={() => setOpen(open === r.id ? null : r.id)}
                accessibilityRole="button"
                accessibilityLabel={`${r.name}, foco ${r.focusLabel}`}
                accessibilityState={{ expanded: open === r.id }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.name} numberOfLines={1}>{r.name}</Text>
                  <Text style={styles.sub} numberOfLines={1}>
                    {r.age} anos · foco: {r.focusLabel}{r.auto ? ' (auto)' : ''}
                    {r.potential ? ` · potencial ${r.potential}` : ''}
                  </Text>
                  <View style={styles.attrs}>
                    {Object.keys(SHORT).map((a) => (
                      <Text key={a} style={[styles.attr, NUM, r.focus === a && styles.attrFocus]}>{SHORT[a]} {r.attrs[a]}</Text>
                    ))}
                  </View>
                </View>
                {r.injured > 0 ? <Text style={styles.hurt}>Lesionado{'\n'}{r.injured} {r.injured === 1 ? 'prova' : 'provas'}</Text> : null}
              </Pressable>
              {open === r.id ? (
                <View style={styles.options}>
                  {['auto', ...Object.keys(ATTR_LABEL)].map((a) => {
                    const on = (a === 'auto' && r.auto) || (!r.auto && r.focus === a);
                    return (
                      <Pressable
                        key={a}
                        style={[styles.chip, on && styles.chipOn]}
                        onPress={() => { onFocus(r.id, a); setOpen(null); }}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                        accessibilityLabel={a === 'auto' ? 'Automático' : ATTR_LABEL[a]}
                      >
                        <Text style={[styles.chipText, on && { color: C.onAccent }]}>{a === 'auto' ? 'Automático' : ATTR_LABEL[a]}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </View>
          ))}
        </Section>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { borderBottomWidth: 1, borderBottomColor: C.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: SP.md, minHeight: 64, paddingVertical: SP.sm },
  name: { fontSize: 16, color: C.text, fontWeight: '600' },
  sub: { fontSize: 12, color: C.muted, marginTop: 1 },
  attrs: { flexDirection: 'row', flexWrap: 'wrap', gap: SP.sm, marginTop: 4 },
  attr: { fontSize: 12, color: C.muted },
  attrFocus: { color: C.accent, fontWeight: '700' },
  hurt: { fontSize: 12, color: C.bad, textAlign: 'right' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: SP.sm, paddingBottom: SP.md },
  chip: { minHeight: 44, paddingHorizontal: SP.md, borderRadius: R.md, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: C.accent, borderColor: C.accent },
  chipText: { fontFamily: F.semi, fontSize: 15, color: C.text },
});
