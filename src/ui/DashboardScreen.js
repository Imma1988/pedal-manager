import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { CountUp, Pressy } from './kit';
import Profile from './Profile';
import { Screen, Section, Row, Button, TextButton, Notice } from './layout';
import { C, R, SP, NUM, F } from './theme';

const eur = (x) => x.toFixed(1).replace('.', ',');
const LEVEL = { seguro: 'Seguro', normal: 'Normal', ambicioso: 'Ambicioso' };

// Decisões de design: o painel é a base do jogo. O cartão da próxima prova traz a convocatória já feita (largar é um toque),
// "Atenção" só aparece quando há algo a resolver e o último resultado fica aqui, sem ecrã próprio. Navegação na barra de baixo.
export default function DashboardScreen({ model, simulating, onLargar, onLineup, onInfo, onSimulate, onSimulateTour, onSeasonEnd, onResult, onAttention, onStandings, onGame }) {
  const { nextRace, myTeam, lastResult, attention } = model;
  const prep = nextRace?.prep;
  const stageCount = nextRace?.stage?.count;
  return (
    <Screen
      title={myTeam.name}
      subtitle={myTeam.points > 0 ? `${model.today} · ${myTeam.rank}.º lugar · ${myTeam.points} pts` : `${model.today} · ainda sem pontos`}
      right={<TextButton label="Jogo" onPress={onGame} />}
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
            <Text key={`m${i}`} style={styles.obj}>• {{ in: 'Contrataste', out: 'Vendeste', free: 'Saiu (contrato acabou)' }[m.kind]} {m.name}{m.price ? ` (${eur(m.price)} M€)` : ''}</Text>
          ))}
          {model.marketReport.mine.filter((m) => m.kind === 'renew').length ? <Text style={styles.obj}>• Renovaste {model.marketReport.mine.filter((m) => m.kind === 'renew').length} contratos</Text> : null}
          {model.marketReport.rivals.map((m, i) => (
            <Text key={`r${i}`} style={styles.obj}>• {m.name}: {m.from} → {m.to} ({eur(m.price)} M€)</Text>
          ))}
        </Section>
      ) : null}

      {nextRace ? (
        <View style={styles.card}>
          <Text style={styles.cardKicker}>Próxima prova ({nextRace.index + 1} de {nextRace.total})</Text>
          <Text style={styles.race} accessibilityRole="header">{nextRace.name}</Text>
          <Text style={[styles.meta, NUM]}>
            {nextRace.stage ? `Etapa ${nextRace.stage.index + 1} de ${stageCount} · ` : ''}{nextRace.date} · {nextRace.km} km · {nextRace.daysTo === 0 ? 'hoje' : `daqui a ${nextRace.daysTo} dias`}
          </Text>
          <Profile course={nextRace.course} km={0} groups={[]} myGroupIndex={-1} />
          <Pressy onPress={onLineup} disabled={!!prep.fixed || simulating} accessibilityLabel={`${prep.fixed ? `Seguem ${prep.chosen} em prova` : `Convocatória ${prep.chosen} de ${prep.size}`}${prep.leaderName ? `, líder ${prep.leaderName}` : ''}${prep.fixed ? '' : '. Toca para mudar'}`} style={styles.prep}>
            <Text style={[styles.prepMain, NUM]}>
              {prep.fixed ? `Seguem ${prep.chosen} em prova` : `Convocatória ${prep.chosen}/${prep.size}`}
              {prep.leaderName ? ` · líder ${prep.leaderName}` : ''}
            </Text>
            {prep.fixed ? <Text style={styles.prepSub}>A convocatória da volta fica fixa.</Text> : <Text style={styles.prepSub}>Já vem sugerida; toca para mudar.</Text>}
          </Pressy>
          <View style={styles.actions}>
            <Button label={simulating ? 'A simular…' : 'Largar'} onPress={onLargar} disabled={!prep.canRace || simulating} />
            <Button label="Percurso e rivais" onPress={onInfo} secondary />
            <View style={styles.simRow}>
              <TextButton label={nextRace.stage ? 'Simular a etapa' : 'Simular a prova'} disabled={!prep.canStart || simulating} onPress={onSimulate} />
              {nextRace.stage ? <TextButton label="Simular a volta" disabled={!prep.canStart || simulating} onPress={onSimulateTour} /> : null}
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.cardKicker}>Época terminada</Text>
          <Text style={styles.meta}>Todas as provas foram corridas.</Text>
          <Button label="Ver balanço da época" onPress={onSeasonEnd} />
        </View>
      )}

      {attention.length > 0 ? (
        <Section title="Atenção">
          {attention.map((a) => (
            <Pressy key={a.id} disabled={simulating} onPress={() => onAttention(a.target)} accessibilityLabel={a.text} style={styles.attn}>
              <Text style={styles.attnText}>{a.text}</Text>
              <Text style={styles.chev}>›</Text>
            </Pressy>
          ))}
        </Section>
      ) : null}

      {lastResult ? (
        <Section title="Último resultado">
          <Pressy onPress={onResult} accessibilityLabel={`Último resultado: ${lastResult.raceName}. Ver classificação completa`} style={styles.last}>
            <View style={{ flex: 1 }}>
              <Text style={styles.lastName}>{lastResult.kind === 'stage' ? `${lastResult.raceName}, etapa ${lastResult.stage + 1}` : lastResult.raceName}</Text>
              <Text style={[styles.meta, NUM]}>
                {lastResult.best ? `Melhor dos teus: ${lastResult.best.position}.º ${lastResult.best.name}` : 'Sem ciclistas classificados'}
                {lastResult.prize ? ` · prémio ${eur(lastResult.prize)} M€` : ''}
              </Text>
            </View>
            <Text style={styles.chev}>›</Text>
          </Pressy>
        </Section>
      ) : null}

      <Section title="Patrocinador">
        <Text style={[styles.meta, NUM]}>Orçamento {eur(model.finance.budget)} M€ · Reserva <CountUp value={model.finance.reserve} format={eur} /> M€ · Reputação {model.finance.reputation}</Text>
        {model.finance.objectives.map((o) => (
          <View key={o.text} style={[styles.obj2, o.met && { borderColor: C.good }]}>
            <Text style={styles.objText}>{o.met ? <Text style={styles.tick} accessibilityLabel="cumprido">✓ </Text> : null}{o.text}</Text>
            <Text style={[styles.meta, NUM, { marginBottom: 0 }]}>{LEVEL[o.level]} · {o.progress}</Text>
          </View>
        ))}
      </Section>

      <Section title="Equipas">
        {model.teamTable.map((t) => <Row key={t.teamId} rank={t.rank} name={t.name} value={t.points} mine={t.mine} />)}
        <TextButton label="Ver classificações ›" onPress={onStandings} />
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
  card: { gap: SP.xs, padding: SP.lg, borderRadius: R.md, borderWidth: 1, borderColor: C.line, backgroundColor: C.surface },
  cardKicker: { fontFamily: F.display, fontSize: 18, color: C.muted },
  race: { fontFamily: F.display, fontSize: 30, lineHeight: 32, color: C.text },
  meta: { fontSize: 15, color: C.muted, marginBottom: SP.sm },
  prep: { minHeight: 56, justifyContent: 'center', paddingVertical: SP.sm, paddingHorizontal: SP.md, marginTop: SP.sm, borderRadius: R.md, borderWidth: 1, borderColor: C.line, backgroundColor: C.bg },
  prepMain: { fontSize: 16, color: C.text, fontWeight: '600' },
  prepSub: { fontSize: 14, color: C.muted, marginTop: 2 },
  actions: { gap: SP.sm, marginTop: SP.md },
  simRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap' },
  attn: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: SP.md, borderRadius: R.md, borderWidth: 1, borderColor: C.warn, marginBottom: SP.sm },
  attnText: { flex: 1, fontSize: 15, color: C.warn },
  chev: { fontSize: 24, color: C.muted, paddingLeft: SP.sm },
  last: { flexDirection: 'row', alignItems: 'center', minHeight: 64, padding: SP.md, borderRadius: R.md, borderWidth: 1, borderColor: C.line },
  lastName: { fontSize: 17, fontWeight: '700', color: C.text, marginBottom: 2 },
  obj2: { padding: SP.md, borderRadius: R.md, borderWidth: 1, borderColor: C.line, marginTop: SP.xs, gap: 2 },
  objText: { fontSize: 15, color: C.text },
});
