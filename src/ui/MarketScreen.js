import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Screen, Section, TextButton, Notice } from './layout';
import { Pressy } from './kit';
import { C, R, SP, NUM, F } from './theme';

const fmt = (v) => `${v.toFixed(1).replace('.', ',')} M€`;
const TABS = [
  ['renew', 'Renovar'],
  ['free', 'Livres'],
  ['others', 'Outras equipas'],
  ['sell', 'Vender'],
];

// Mercado da pré-época: renovar, contratar livres, comprar a outras equipas e vender. Preços de jogo (estimativas).
export default function MarketScreen({ model, onBuy, onSell, onRenew, onBack }) {
  const [tab, setTab] = useState(model.tabs.renew.length ? 'renew' : 'free');
  const list = model.tabs[tab];
  const shown = tab === 'others' ? list.slice(0, 40) : list;
  return (
    <Screen
      title="Mercado"
      subtitle={`Reserva ${fmt(model.reserve)} · Plantel ${model.squadSize}`}
      right={<TextButton label="Voltar" onPress={onBack} />}
    >
      {!model.open ? <Notice>O mercado abre na pré-época e de 1 a 15 de agosto: aqui só podes consultar.</Notice> : null}
      {model.window === 'verão' ? <Notice>Janela de verão (até 15 de agosto): ainda podes fazer {model.movesLeft} {model.movesLeft === 1 ? 'movimento' : 'movimentos'} (compras ou vendas).</Notice> : null}
      {model.problems.length ? <Notice>{model.problems.join(' ')}</Notice> : null}
      <View style={styles.tabs}>
        {TABS.map(([id, label]) => (
          <Pressy key={id} onPress={() => setTab(id)} accessibilityLabel={`${label}, ${model.tabs[id].length}`} selected={tab === id} style={[styles.tab, tab === id && styles.tabOn]}>
            <Text style={[styles.tabText, tab === id && { color: C.onAccent }]}>{label} {model.tabs[id].length}</Text>
          </Pressy>
        ))}
      </View>
      <Section title={TABS.find(([id]) => id === tab)[1]}>
        {shown.length === 0 ? <Text style={styles.sub}>{tab === 'renew' ? 'Nenhum contrato a acabar.' : tab === 'free' ? 'Não há ciclistas livres.' : 'Sem ciclistas.'}</Text> : null}
        {shown.map((r) => (
          <View key={r.id} style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={1}>{r.name}</Text>
              <Text style={[styles.sub, NUM]} numberOfLines={2}>
                {r.typeLabel} · {r.age} anos · nível {r.ovr}
                {r.teamName ? ` · ${r.teamName}` : ''}
                {tab === 'renew' ? ` · salário ${fmt(r.salary)}` : ''}
              </Text>
              {r.reason ? <Text style={styles.reason}>{r.reason}</Text> : null}
            </View>
            {!model.open ? null : tab === 'renew' ? (
              <View style={styles.years}>
                {[1, 2, 3].map((y) => (
                  <Pressy key={y} onPress={() => onRenew(r.id, y)} accessibilityLabel={`Renovar ${r.name} por ${y} ${y === 1 ? 'época' : 'épocas'}`} style={styles.yearBtn}>
                    <Text style={styles.yearText}>{y}</Text>
                  </Pressy>
                ))}
              </View>
            ) : (
              <Pressy
                onPress={() => (tab === 'sell' ? onSell(r.id) : onBuy(r.id))}
                disabled={!!r.reason}
                accessibilityLabel={`${tab === 'sell' ? 'Vender' : 'Comprar'} ${r.name} por ${fmt(tab === 'sell' ? r.saleValue : r.price)}`}
                style={[styles.btn, r.reason && { opacity: 0.35 }]}
              >
                <Text style={styles.btnText}>{tab === 'sell' ? 'Vender' : 'Comprar'}</Text>
                <Text style={[styles.btnPrice, NUM]}>{fmt(tab === 'sell' ? r.saleValue : r.price)}</Text>
              </Pressy>
            )}
          </View>
        ))}
        {tab === 'others' && list.length > shown.length ? <Text style={styles.sub}>A mostrar os 40 melhores de {list.length}.</Text> : null}
        {tab === 'renew' ? <Text style={styles.sub}>Toca em 1, 2 ou 3 para renovar por esse número de épocas. Quem não renovares sai para os livres.</Text> : null}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: SP.sm },
  tab: { minHeight: 44, paddingHorizontal: SP.md, justifyContent: 'center', borderRadius: R.md, borderWidth: 1, borderColor: C.line },
  tabOn: { backgroundColor: C.accent, borderColor: C.accent },
  tabText: { fontSize: 14, color: C.text, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: SP.md, minHeight: 64, paddingVertical: SP.sm, borderBottomWidth: 1, borderBottomColor: C.line },
  name: { fontSize: 16, color: C.text, fontWeight: '600' },
  sub: { fontSize: 12, color: C.muted, marginTop: 1 },
  reason: { fontSize: 12, color: C.bad, marginTop: 1 },
  btn: { minWidth: 88, minHeight: 48, paddingHorizontal: SP.sm, alignItems: 'center', justifyContent: 'center', borderRadius: R.md, borderWidth: 1, borderColor: C.accent },
  btnText: { fontSize: 14, color: C.accent, fontWeight: '700' },
  btnPrice: { fontFamily: F.semi, fontSize: 13, color: C.text },
  years: { flexDirection: 'row', gap: SP.xs },
  yearBtn: { width: 44, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: R.md, borderWidth: 1, borderColor: C.accent },
  yearText: { fontFamily: F.semi, fontSize: 18, color: C.accent },
});
