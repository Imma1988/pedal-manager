import React from 'react';
import { View, Text, ScrollView, StyleSheet, Platform, StatusBar } from 'react-native';
import { Pressy } from './kit';
import { C, R, SP, NUM, F } from './theme';

// Peças comuns dos ecrãs de gestão (início, painel, resultado, fim de época). Mesmo tema da corrida.
export const TOP = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) + 8 : 52;

// Ecrã com título, conteúdo a deslizar e rodapé fixo (a ação principal fica sempre ao alcance do polegar).
export function Screen({ title, subtitle, right, children, footer }) {
  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          {subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
          <Text style={styles.title} numberOfLines={2} accessibilityRole="header">{title}</Text>
        </View>
        {right}
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>{children}</ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </View>
  );
}

export function Section({ title, children }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} accessibilityRole="header">{title}</Text>
      {children}
    </View>
  );
}

// Linha de tabela: posição, nome (e linha de apoio), valor à direita. A minha equipa a amarelo.
export function Row({ rank, name, sub, value, mine }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.rank, NUM, mine && { color: C.accent }]}>{rank}</Text>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowName, mine && styles.mine]} numberOfLines={1}>{name}</Text>
        {sub ? <Text style={[styles.rowSub, NUM]} numberOfLines={1}>{sub}</Text> : null}
      </View>
      <Text style={[styles.value, NUM, mine && { color: C.accent }]}>{value}</Text>
    </View>
  );
}

export function Button({ label, onPress, disabled, secondary }) {
  return (
    <Pressy onPress={onPress} disabled={disabled} accessibilityLabel={label} style={[styles.btn, secondary && styles.btnSecondary, disabled && styles.btnOff]}>
      <Text style={[styles.btnText, secondary && styles.btnTextSecondary]}>{label}</Text>
    </Pressy>
  );
}

// Botão de texto pequeno com área de toque de 48 px.
export function TextButton({ label, onPress, disabled }) {
  return (
    <Pressy onPress={onPress} disabled={disabled} accessibilityLabel={label} style={[styles.textBtn, disabled && styles.btnOff]}>
      <Text style={styles.textBtnText}>{label}</Text>
    </Pressy>
  );
}

export const Notice = ({ children }) => (
  <View style={styles.notice} accessibilityRole="alert"><Text style={styles.noticeText}>{children}</Text></View>
);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, paddingTop: TOP },
  header: { flexDirection: 'row', alignItems: 'center', gap: SP.md, paddingHorizontal: SP.lg, paddingBottom: SP.md },
  subtitle: { fontSize: 14, color: C.muted },
  title: { fontFamily: F.display, fontSize: 36, lineHeight: 38, color: C.text },
  content: { paddingHorizontal: SP.lg, paddingBottom: SP.xl, gap: SP.xl },
  footer: { paddingHorizontal: SP.lg, paddingTop: SP.md, paddingBottom: Platform.OS === 'android' ? SP.xl : 28, gap: SP.sm, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.bg },
  section: { gap: SP.xs },
  sectionTitle: { fontFamily: F.display, fontSize: 20, color: C.muted, paddingBottom: SP.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: SP.md, minHeight: 48, paddingVertical: SP.sm, borderBottomWidth: 1, borderBottomColor: C.line },
  rank: { width: 28, fontFamily: F.display, fontSize: 20, color: C.muted },
  rowName: { fontSize: 16, color: C.text, fontWeight: '600' },
  rowSub: { fontSize: 13, color: C.muted, marginTop: 1 },
  value: { minWidth: 48, textAlign: 'right', fontFamily: F.display, fontSize: 22, color: C.text },
  mine: { color: C.accent, fontWeight: '700' },
  btn: { minHeight: 52, borderRadius: R.md, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  btnSecondary: { backgroundColor: 'transparent', borderWidth: 1, borderColor: C.line },
  btnOff: { opacity: 0.4 },
  btnText: { fontSize: 17, fontWeight: '700', color: C.onAccent },
  btnTextSecondary: { color: C.text },
  textBtn: { minHeight: 48, minWidth: 48, paddingHorizontal: SP.md, alignItems: 'center', justifyContent: 'center' },
  textBtnText: { fontSize: 15, color: C.muted },
  notice: { padding: SP.md, borderRadius: R.md, borderWidth: 1, borderColor: C.warn },
  noticeText: { fontSize: 14, color: C.warn, lineHeight: 20 },
});
