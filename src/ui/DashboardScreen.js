import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { CountUp } from './kit';
import Profile from './Profile';
import { Screen, Section, Row, Button, TextButton, Notice } from './layout';
import { C, SP, NUM, F } from './theme';

// Decisões de design: o painel responde a "o que faço a seguir?" (prova + botão fixo em baixo) e "como estou?" (linha da equipa
// e duas tabelas curtas). Tabelas em linhas com números tabulares, a minha equipa a amarelo; sem cartões repetidos.
export default function DashboardScreen({ model, onPlay, onSeasonEnd, onPlantel, onMenu }) {
  const { nextRace, myTeam } = model;
  return (
    <Screen
      title={myTeam.name}
      subtitle={myTeam.points > 0 ? `${model.today} · ${myTeam.rank}.º lugar · ${myTeam.points} pts` : `${model.today} · ainda sem pontos`}
      right={<TextButton label="Menu" onPress={onMenu} />}
      footer={
        <>
          {nextRace ? <Button label="Ver prova" onPress={onPlay} /> : <Button label="Ver balanço da época" onPress={onSeasonEnd} />}
          <Button label={model.hasInjured > 0 ? `Plantel (${model.hasInjured} ${model.hasInjured === 1 ? 'lesionado' : 'lesionados'})` : 'Plantel'} onPress={onPlantel} secondary />
        </>
      }
    >
      {model.report && (model.report.retired.length > 0 || model.report.rookies.length > 0 || model.report.othersRetired > 0) ? (
        <Notice>
          {model.report.retired.length > 0 ? `Reformaram-se: ${model.report.retired.map((r) => r.name).join(', ')}. ` : ''}
          {model.report.rookies.length > 0 ? `Entram: ${model.report.rookies.map((r) => `${r.name} (${r.typeLabel.toLowerCase()})`).join(', ')}. ` : ''}
          {model.report.othersRetired > 0 ? `${model.report.othersRetired} reformas noutras equipas.` : ''}
        </Notice>
      ) : null}
      {model.marketReport && (model.marketReport.mine.length || model.marketReport.rivals.length) ? (
        <Section title="Mercado">
          {model.marketReport.mine.filter((m) => m.kind !== 'renew').map((m, i) => (
            <Text key={`m${i}`} style={styles.obj}>• {{ in: 'Contrataste', out: 'Vendeste', free: 'Saiu (contrato acabou)' }[m.kind]} {m.name}{m.price ? ` (${m.price.toFixed(1).replace('.', ',')} M€)` : ''}</Text>
          ))}
          {model.marketReport.mine.filter((m) => m.kind === 'renew').length ? <Text style={styles.obj}>• Renovaste {model.marketReport.mine.filter((m) => m.kind === 'renew').length} contratos</Text> : null}
          {model.marketReport.rivals.map((m, i) => (
            <Text key={`r${i}`} style={styles.obj}>• {m.name}: {m.from} → {m.to} ({m.price.toFixed(1).replace('.', ',')} M€)</Text>
          ))}
        </Section>
      ) : null}
      <Section title="Patrocinador">
        <Text style={[styles.meta, NUM]}>Orçamento {model.finance.budget.toFixed(1).replace('.', ',')} M€ · Reserva <CountUp value={model.finance.reserve} format={(x) => x.toFixed(1).replace('.', ',')} /> M€ · Reputação {model.finance.reputation}</Text>
        {model.finance.objectives.map((o) => <Text key={o.text} style={styles.obj}>{o.met ? <Text style={styles.tick} accessibilityLabel="cumprido">✓ </Text> : '• '}{o.text} · {{ seguro: 'Seguro', normal: 'Normal', ambicioso: 'Ambicioso' }[o.level]} ({o.progress})</Text>)}
      </Section>
      {nextRace ? (
        <Section title={`Próxima prova (${nextRace.index + 1} de ${nextRace.total})`}>
          <Text style={styles.race}>{nextRace.name}</Text>
          {nextRace.stage ? <Text style={styles.meta}>Etapa {nextRace.stage.index + 1} de {nextRace.stage.count}</Text> : null}
          <Text style={[styles.meta, NUM]}>{nextRace.date} · {nextRace.km} km · {nextRace.daysTo === 0 ? 'hoje' : `daqui a ${nextRace.daysTo} dias`}</Text>
          <Profile course={nextRace.course} km={0} groups={[]} myGroupIndex={-1} />
        </Section>
      ) : (
        <Section title="Época terminada">
          <Text style={styles.meta}>Todas as provas foram corridas.</Text>
        </Section>
      )}
      <Section title="Equipas">
        {model.teamTable.map((t) => <Row key={t.teamId} rank={t.rank} name={t.name} value={t.points} mine={t.mine} />)}
      </Section>
      <Section title="Ciclistas">
        {model.riderTable.map((r) => <Row key={r.rank} rank={r.rank} name={r.name} sub={r.teamName} value={r.points} mine={r.mine} />)}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  obj: { fontSize: 14, color: C.text, lineHeight: 20 },
  tick: { color: C.good, fontWeight: '700' },
  race: { fontFamily: F.display, fontSize: 30, lineHeight: 32, color: C.text },
  meta: { fontSize: 15, color: C.muted, marginBottom: SP.sm },
});
