import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Screen, Button, TextButton } from './layout';
import { C, SP, NUM } from './theme';

// Jogos gravados: abrir ou apagar. `items`: [{ id, title, detail, current, outdated }].
export default function SavesScreen({ items, onOpen, onDelete, onBack }) {
  return (
    <Screen title="Jogos gravados" subtitle={`${items.length} ${items.length === 1 ? 'gravação' : 'gravações'}`} right={<TextButton label="Voltar" onPress={onBack} />}>
      {items.length === 0 ? <Text style={styles.sub}>Ainda não há jogos gravados.</Text> : null}
      {items.map((it) => (
        <View key={it.id} style={styles.card}>
          <Text style={styles.title}>{it.title}{it.current ? ' · em jogo' : ''}</Text>
          <Text style={[styles.sub, NUM]}>{it.detail}</Text>
          <View style={styles.actions}>
            {it.outdated ? <Text style={styles.sub}>Versão antiga: já não pode ser aberto.</Text> : <Button label="Abrir" onPress={() => onOpen(it.id)} />}
            <Button label="Apagar" onPress={() => onDelete(it.id)} secondary />
          </View>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: SP.xs, paddingVertical: SP.md, borderBottomWidth: 1, borderBottomColor: C.line },
  title: { fontSize: 17, color: C.text, fontWeight: '700' },
  sub: { fontSize: 14, color: C.muted },
  actions: { gap: SP.sm, marginTop: SP.sm },
});
