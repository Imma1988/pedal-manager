import React from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { Screen, Button, TextButton, Notice } from './layout';
import { C, SP } from './theme';

// Menu de gestão: sempre acessível a partir do painel, pré-época e fim de época. O mercado só abre na pré-época.
export default function MenuScreen({ marketOpen, onPlantel, onCalendar, onMarket, onFinance, onStandings, onNewGame, onCopy, onSaves, note, onBack }) {
  return (
    <Screen title="Menu" subtitle="Gestão da equipa" right={<TextButton label="Voltar" onPress={onBack} />}>
      <View style={styles.list}>
        <Button label="Plantel" onPress={onPlantel} secondary />
        <Button label="Calendário" onPress={onCalendar} secondary />
        <Button label={marketOpen ? 'Mercado e renovações' : 'Mercado e renovações (só consulta)'} onPress={onMarket} secondary />
        <Button label="Objetivos e finanças" onPress={onFinance} secondary />
        <Button label="Classificações" onPress={onStandings} secondary />
      </View>
      {!marketOpen ? <Notice>O mercado abre na pré-época: só aí podes comprar, vender e renovar.</Notice> : null}
      <View style={styles.list}>
        <Text style={styles.sep}>Jogo</Text>
        <Button label="Guardar uma cópia deste jogo" onPress={onCopy} secondary />
        <Button label="Jogos gravados" onPress={onSaves} secondary />
        <Button label="Novo jogo" onPress={onNewGame} secondary />
        {note ? <Notice>{note}</Notice> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: SP.sm },
  sep: { fontSize: 14, color: C.muted },
});
