import React from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { Screen, Button, TextButton, Notice } from './layout';
import { C, SP } from './theme';

// Jogo: gravações e novo jogo (o que antes estava no fundo do Menu). "Novo jogo" abre a escolha de equipa e não apaga nada.
export default function GameScreen({ note, onCopy, onSaves, onNewGame, onBack }) {
  return (
    <Screen title="Jogo" subtitle="Gravações" right={<TextButton label="Voltar" onPress={onBack} />}>
      <View style={styles.list}>
        <Button label="Guardar uma cópia deste jogo" onPress={onCopy} secondary />
        <Button label="Jogos gravados" onPress={onSaves} secondary />
      </View>
      {note ? <Notice>{note}</Notice> : null}
      <View style={styles.list}>
        <Text style={styles.sep}>Começar de novo</Text>
        <Button label="Novo jogo" onPress={onNewGame} secondary />
        <Text style={styles.hint}>Os jogos gravados ficam como estão; o novo ganha uma gravação própria.</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: SP.sm },
  sep: { fontSize: 14, color: C.muted },
  hint: { fontSize: 14, color: C.muted },
});
