import React from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import Svg, { Path, Circle, Rect, Line } from 'react-native-svg';
import { Pressy } from './kit';
import { C, SP } from './theme';

// Barra de separadores: sempre visível nos ecrãs de gestão. Ícones vetoriais com o mesmo traço (1,8).
const TABS = [
  { id: 'painel', label: 'Painel' },
  { id: 'plantel', label: 'Plantel' },
  { id: 'calendario', label: 'Calendário' },
  { id: 'mercado', label: 'Mercado' },
  { id: 'financas', label: 'Finanças' },
];

function Icon({ id, color }) {
  const p = { stroke: color, strokeWidth: 1.8, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' };
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      {id === 'painel' ? <Path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z" {...p} /> : null}
      {id === 'plantel' ? <><Circle cx={9} cy={8} r={3} {...p} /><Path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" {...p} /><Circle cx={17} cy={9} r={2.4} {...p} /><Path d="M16 14.2c2.8 0 5 2.2 5 5.3" {...p} /></> : null}
      {id === 'calendario' ? <><Rect x={4} y={5} width={16} height={15} rx={2} {...p} /><Line x1={4} y1={10} x2={20} y2={10} {...p} /><Line x1={9} y1={3} x2={9} y2={7} {...p} /><Line x1={15} y1={3} x2={15} y2={7} {...p} /></> : null}
      {id === 'mercado' ? <><Path d="M4 8h14m-4-4 4 4-4 4" {...p} /><Path d="M20 16H6m4-4-4 4 4 4" {...p} /></> : null}
      {id === 'financas' ? <><Circle cx={12} cy={12} r={8} {...p} /><Path d="M14.5 9.5c-.4-.9-1.3-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1.2 0-2.1-.6-2.5-1.5M12 6.5V8m0 8v1.5" {...p} /></> : null}
    </Svg>
  );
}

export default function TabBar({ active, onSelect }) {
  return (
    <View style={styles.bar} accessibilityRole="tablist">
      {TABS.map((t) => {
        const on = t.id === active;
        const color = on ? C.accent : C.muted;
        return (
          <Pressy key={t.id} onPress={() => onSelect(t.id)} containerStyle={styles.cell} style={styles.tab} accessibilityRole="tab" selected={on} accessibilityLabel={t.label}>
            <Icon id={t.id} color={color} />
            <Text style={[styles.label, { color }, on && styles.labelOn]} numberOfLines={1}>{t.label}</Text>
          </Pressy>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.bg, paddingBottom: Platform.OS === 'android' ? SP.sm : 22 },
  cell: { flex: 1 },
  tab: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: SP.xs },
  label: { fontSize: 12 },
  labelOn: { fontWeight: '700' },
});
