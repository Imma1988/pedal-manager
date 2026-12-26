import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Pressy } from './kit';
import { C, R, SP } from './theme';

function Row({ label, options, value, onChange }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label} numberOfLines={1}>{label}</Text>
      <View style={styles.buttons}>
        {options.map(([id, text, full]) => {
          const on = value === id;
          return (
            <View key={String(id)} style={styles.cell}>
              <Pressy onPress={() => onChange(id)} selected={on} accessibilityLabel={`${label}: ${full ?? text}`} style={[styles.btn, on && styles.on]}>
                <Text style={[styles.btnText, on && styles.onText]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.85}>{text}</Text>
              </Pressy>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export default function OrderBar({ player, onPlayer, highlight, teamOnly }) {
  return (
    <View style={[styles.bar, highlight && styles.barHot]}>
      {teamOnly ? null : <Row label="Líder" value={player.leader} onChange={(v) => onPlayer({ leader: v })} options={[['seguir', 'Seguir'], ['atacar', 'Atacar'], ['esperar_sprint', 'Esperar sprint']]} />}
      {teamOnly ? null : <Row label="Gregários" value={player.gregarios} onChange={(v) => onPlayer({ gregarios: v })} options={[['controlar', 'Controlar'], ['proteger', 'Proteger'], ['fuga', 'Fuga'], ['poupar', 'Poupar']]} />}
      <Row label="Esforço" value={player.effort} onChange={(v) => onPlayer({ effort: v })} options={[['baixa', 'Baixo'], ['normal', 'Normal'], ['alta', 'Alto']]} />
    </View>
  );
}

const ICON = { pause: 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z', play: 'M8 5.5v13l11-6.5z', fast: 'M3 6l8 6-8 6zM12 6l8 6-8 6z' };

// Controlo de tempo: três botões só com ícone (44 px) para o cabeçalho.
export function TimeControl({ speed, onSpeed }) {
  const items = [[0, '', 'Pausa'], [1, '×1', 'Velocidade normal'], [2, '×2', 'Velocidade duas vezes'], [4, '×4', 'Velocidade quatro vezes']];
  return (
    <View style={styles.time}>
      {items.map(([v, text, label]) => {
        const on = speed === v;
        return (
          <Pressy key={v} onPress={() => onSpeed(v)} selected={on} accessibilityLabel={label} style={[styles.timeBtn, on && styles.on]}>
            {v === 0 ? <Svg width={18} height={18} viewBox="0 0 24 24"><Path d={ICON.pause} fill={on ? C.onAccent : C.text} /></Svg> : <Text style={[styles.timeText, on && styles.onText]}>{text}</Text>}
          </Pressy>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderTopWidth: 1, borderTopColor: C.line, paddingHorizontal: SP.md, paddingTop: SP.md, paddingBottom: SP.lg, gap: SP.sm, backgroundColor: C.bg },
  barHot: { borderTopColor: C.accent },
  row: { flexDirection: 'row', alignItems: 'center', gap: SP.sm },
  label: { width: 66, fontSize: 14, color: C.muted },
  buttons: { flex: 1, flexDirection: 'row', gap: 4 },
  cell: { flex: 1 },
  btn: { minHeight: 44, borderRadius: R.md, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  on: { backgroundColor: C.accent, borderColor: C.accent },
  btnText: { fontSize: 13, fontWeight: '500', color: C.text, textAlign: 'center' },
  onText: { color: C.onAccent, fontWeight: '700' },
  time: { flexDirection: 'row', gap: 4 },
  timeBtn: { minWidth: 40, height: 44, paddingHorizontal: 6, flexDirection: 'row', gap: 4, borderRadius: R.md, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  timeText: { fontSize: 13, fontWeight: '600', color: C.text },
});
