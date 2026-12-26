import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, BackHandler, Platform, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts, BarlowCondensed_600SemiBold, BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed';
import RaceScreen from './src/ui/RaceScreen';
import HomeScreen from './src/ui/HomeScreen';
import StageResultScreen from './src/ui/StageResultScreen';
import StartListScreen from './src/ui/StartListScreen';
import TeamSelectScreen from './src/ui/TeamSelectScreen';
import BriefingScreen from './src/ui/BriefingScreen';
import LineupScreen from './src/ui/LineupScreen';
import PlantelScreen from './src/ui/PlantelScreen';
import PreseasonScreen from './src/ui/PreseasonScreen';
import OffersScreen from './src/ui/OffersScreen';
import MarketScreen from './src/ui/MarketScreen';
import GameScreen from './src/ui/GameScreen';
import TabBar from './src/ui/TabBar';
import CalendarScreen from './src/ui/CalendarScreen';
import StandingsScreen from './src/ui/StandingsScreen';
import FinanceScreen from './src/ui/FinanceScreen';
import { sellRider, negotiateBuy, negotiateRenew } from './src/market';
import DashboardScreen from './src/ui/DashboardScreen';
import ResultScreen from './src/ui/ResultScreen';
import SeasonEndScreen from './src/ui/SeasonEndScreen';
import { startGame, startSeason, acceptOffer, finishRace, finishStage, stageIndexOf, newSeason, isSeasonOver, currentRace, closeSummer } from './src/game';
import { dashboardModel, briefingModel, resultModel, seasonEndModel, lineupModel, initialSelection, toggleSelection, setLeader, rosterModel, setFocus, allAuto, preseasonModel, teamChoiceModel, startListModel, stageResultModel, offersModel, marketModel, calendarModel, standingsModel, financeModel, tabOf, draftFor } from './src/ui/viewmodel';
import { saveGame, listSaves, clearGame, newSlotId } from './src/ui/storage';
import SavesScreen from './src/ui/SavesScreen';
import { createSession, simulateRace, simulateStage, simulateTour } from './src/ui/session';
import { raceField, raceSeed } from './src/game';
import { courseById } from './src/courses2026';

// Pergunta sim/não (no navegador, onde Alert não existe, usa confirm).
function confirmar(titulo, texto, onSim) {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.confirm(`${titulo}\n${texto}`)) onSim();
    return;
  }
  Alert.alert(titulo, texto, [{ text: 'Cancelar', style: 'cancel' }, { text: 'Sim', style: 'destructive', onPress: onSim }]);
}

const resumo = (g) => {
  const r = currentRace(g);
  return r ? `Época ${g.season}, prova ${r.index + 1} de ${g.calendar.length}: ${r.course.name}` : `Época ${g.season} terminada`;
};

export default function App() {
  const [loaded] = useFonts({ BarlowCondensed_600SemiBold, BarlowCondensed_700Bold });
  const [boot, setBoot] = useState(false);
  const [saves, setSaves] = useState([]); // gravações: [{ id, game|null, outdated, at }], da mais recente
  const slotRef = useRef(null); // ranhura do jogo em curso (null: ainda não gravado)
  const [menuNote, setMenuNote] = useState(null);
  const latest = saves.find((x) => x.game) ?? null;
  const saved = latest?.game ?? null; // jogo mais recente (para "Continuar")
  const outdated = !saved && saves.some((x) => x.outdated); // só há gravações de uma versão antiga
  const [game, setGame] = useState(null);
  const [screen, setScreen] = useState({ name: 'home' });
  const [saveFailed, setSaveFailed] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [marketNote, setMarketNote] = useState(null);
  const [lineupDraft, setLineupDraft] = useState(null); // convocatória em preparação: { season, index, selection }
  const [preChoice, setPreChoice] = useState(null); // escolhas da pré-época (treino e objetivos) enquanto não começas a época

  useEffect(() => {
    listSaves().then((l) => {
      setSaves(l);
      setBoot(true);
    });
  }, []);

  const persist = useCallback(async (g) => {
    setGame(g);
    if (!slotRef.current) slotRef.current = newSlotId();
    const id = slotRef.current;
    setSaves((l) => [{ id, game: g, outdated: false, at: Date.now() }, ...l.filter((x) => x.id !== id)]);
    setSaveFailed(!(await saveGame(g, id)));
  }, []);

  const toHome = () => setScreen({ name: 'home' });
  // Ecrã "Jogo" (gravações e novo jogo): guarda o ecrã de origem para o "Voltar".
  const openMenu = (from) => { setMenuNote(null); setScreen({ name: 'game', from }); };
  const goTab = (id) => {
    if (id === 'painel') toDashboard(game);
    else setScreen({ name: { plantel: 'plantel', calendario: 'calendar', mercado: 'market', financas: 'finance' }[id] });
  };
  const toDashboard = (g) => setScreen({ name: g.finance.dismissed ? 'offers' : g.finance.preseason ? 'preseason' : isSeasonOver(g) ? 'seasonEnd' : 'dashboard' });

  // Botão "voltar" do Android: sai da corrida (com confirmação) ou volta ao menu; nos resultados volta ao painel.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (screen.name === 'race') confirmar('Abandonar a corrida?', 'Perdes esta corrida; o resto do jogo fica como estava.', () => setScreen({ name: 'dashboard' }));
      else if (['calendar', 'standings', 'finance', 'market', 'plantel'].includes(screen.name)) toDashboard(game);
      else if (screen.name === 'game') (screen.from ? setScreen({ name: screen.from }) : toDashboard(game));
      else if (screen.name === 'preseason' || screen.name === 'offers' || screen.name === 'teamSelect' || screen.name === 'saves') toHome();
      else if (screen.name === 'lineup' || screen.name === 'briefing' || screen.name === 'result' || screen.name === 'stageResult') setScreen({ name: 'dashboard' });
      else if (screen.name === 'startList') setScreen({ name: 'briefing', index: screen.index });
      else if (screen.name === 'dashboard' || screen.name === 'seasonEnd') toHome();
      else if (screen.name === 'home') return false;
      return true;
    });
    return () => sub.remove();
  }, [screen, game]);

  if (!loaded || !boot) return null;

  const novoJogo = () => {
    // Novo jogo: primeiro escolhes a equipa (o plantel é o mesmo; a semente fica fixa até confirmares).
    // Os jogos gravados ficam como estão: o novo ganha uma gravação própria.
    slotRef.current = null;
    setLineupDraft(null);
    setScreen({ name: 'teamSelect', seed: Math.floor(Math.random() * 1e6) + 1 });
  };
  const abrir = (id) => {
    const it = saves.find((x) => x.id === id);
    if (!it?.game) return;
    slotRef.current = id;
    setLineupDraft(null);
    setPreChoice(null);
    setGame(it.game);
    toDashboard(it.game);
  };
  const continuar = () => abrir(latest.id);
  const apagar = (id) => confirmar('Apagar este jogo?', 'A gravação é apagada e não se recupera.', async () => {
    await clearGame(id);
    setSaves((l) => l.filter((x) => x.id !== id));
    if (slotRef.current === id) slotRef.current = null;
  });
  const copiar = async () => {
    const id = newSlotId();
    const ok = await saveGame(game, id);
    if (ok) setSaves((l) => [{ id, game, outdated: false, at: Date.now() }, ...l]);
    setMenuNote(ok ? 'Cópia guardada em Jogos gravados. Continuas a jogar neste jogo.' : 'Não foi possível guardar a cópia.');
  };
  const savesList = () => saves.map((x) => ({ id: x.id, title: x.game ? `${x.game.teams.find((t) => t.id === x.game.playerTeamId)?.name} · ${resumo(x.game)}` : 'Gravação antiga', detail: x.at ? new Date(x.at).toLocaleString('pt-PT') : 'Gravação anterior', current: slotRef.current === x.id && !!game, outdated: !x.game }));

  let body;
  if (screen.name === 'home' || (!game && screen.name !== 'saves' && screen.name !== 'teamSelect')) {
    body = <HomeScreen summary={saved ? resumo(saved) : null} outdated={outdated} count={saves.filter((x) => x.game).length} onContinue={continuar} onNew={novoJogo} onSaves={() => setScreen({ name: 'saves' })} />;
  } else if (screen.name === 'saves') {
    body = <SavesScreen items={savesList()} onOpen={abrir} onDelete={apagar} onBack={() => (screen.from && game ? toDashboard(game) : toHome())} />;
  } else if (screen.name === 'teamSelect') {
    body = <TeamSelectScreen model={teamChoiceModel(startGame(screen.seed))} onBack={toHome} onChoose={(id) => { persist(startGame(screen.seed, id)); setPreChoice(null); setScreen({ name: 'preseason' }); }} />;
  } else if (screen.name === 'preseason') {
    body = <PreseasonScreen model={preseasonModel(game)} choice={preChoice} onChoice={setPreChoice} onMarket={() => setScreen({ name: 'market' })} onMenu={() => openMenu('preseason')} onStart={async (level, objectiveLevels) => { await persist(startSeason(game, level, objectiveLevels)); setPreChoice(null); setScreen({ name: 'dashboard' }); }} />;
  } else if (screen.name === 'market') {
    body = <MarketScreen model={marketModel(game)} note={marketNote} onPropose={({ kind, id, years, offer }) => { const res = kind === 'renew' ? negotiateRenew(game, id, years, offer) : negotiateBuy(game, id, offer, years); const nome = game.riders.find((r) => r.id === id)?.name; setMarketNote(res.accepted ? `${nome} aceitou a proposta.` : res.reason); persist(res.game); }} onSell={(id) => { setMarketNote(null); persist(sellRider(game, id)); }} onBack={game.finance.preseason ? () => { setMarketNote(null); setScreen({ name: 'preseason' }); } : undefined} />;
  } else if (screen.name === 'game') {
    body = <GameScreen note={menuNote} onCopy={copiar} onSaves={() => setScreen({ name: 'saves', from: 'game' })} onNewGame={novoJogo} onBack={() => (screen.from ? setScreen({ name: screen.from }) : toDashboard(game))} />;
  } else if (screen.name === 'calendar') {
    body = <CalendarScreen model={calendarModel(game)} season={game.season} />;
  } else if (screen.name === 'standings') {
    body = <StandingsScreen model={standingsModel(game)} season={game.season} onBack={() => toDashboard(game)} />;
  } else if (screen.name === 'finance') {
    body = <FinanceScreen model={financeModel(game)} season={game.season} />;
  } else if (screen.name === 'offers') {
    body = <OffersScreen model={offersModel(game)} onAccept={async (id) => { await persist(acceptOffer(game, id)); setScreen({ name: 'preseason' }); }} />;
  } else if (screen.name === 'dashboard') {
    const race = currentRace(game);
    const selection = race ? draftFor(lineupDraft, game, race.index) : undefined;
    const entry = race ? game.calendar[race.index] : null;
    // Simula (com as ordens por omissão) a prova, a etapa atual ou o resto da volta; "A simular…" aparece antes de o motor ocupar o fio.
    const simular = (tour) => {
      setSimulating(true);
      setTimeout(async () => {
        const base = closeSummer(game);
        const lineup = stageIndexOf(entry) > 0 ? undefined : selection;
        let g;
        if (entry.stages) g = tour ? simulateTour(base, race.index, lineup) : simulateStage(base, race.index, lineup);
        else g = finishRace(base, race.index, simulateRace(createSession({ seed: raceSeed(base, race.index), course: courseById(entry.courseId), field: raceField(base, race.index, lineup), playerTeamId: base.playerTeamId })));
        await persist(g);
        setSimulating(false);
      }, 50);
    };
    const largar = () => {
      const fechado = closeSummer(game);
      if (fechado !== game) persist(fechado);
      const si = entry.stages ? stageIndexOf(entry) : 0;
      setScreen({ name: 'race', index: race.index, lineup: si > 0 ? undefined : selection, stage: si });
    };
    body = (
      <DashboardScreen
        model={dashboardModel(game, selection)}
        simulating={simulating}
        onLargar={largar}
        onLineup={() => setScreen({ name: 'lineup', index: race.index, selection })}
        onInfo={() => setScreen({ name: 'briefing', index: race.index })}
        onSimulate={() => simular(false)}
        onSimulateTour={() => simular(true)}
        onSeasonEnd={() => setScreen({ name: 'seasonEnd' })}
        onResult={() => { const lr = dashboardModel(game).lastResult; setScreen(lr.kind === 'stage' ? { name: 'stageResult', index: lr.index, stage: lr.stage } : { name: 'result', index: lr.index }); }}
        onAttention={(target) => (target === 'plantel' ? setScreen({ name: 'plantel' }) : setScreen({ name: 'lineup', index: race.index, selection }))}
        onStandings={() => setScreen({ name: 'standings' })}
        onGame={() => openMenu('dashboard')}
      />
    );
  } else if (screen.name === 'plantel') {
    body = <PlantelScreen model={rosterModel(game)} onFocus={(id, f) => persist(setFocus(game, id, f))} onAllAuto={() => persist(allAuto(game))} />;
  } else if (screen.name === 'briefing') {
    body = <BriefingScreen model={briefingModel(game, screen.index)} onBack={() => setScreen({ name: 'dashboard' })} onStartList={() => setScreen({ name: 'startList', index: screen.index })} />;
  } else if (screen.name === 'startList') {
    body = <StartListScreen model={startListModel(game, screen.index)} onBack={() => setScreen({ name: 'briefing', index: screen.index })} />;
  } else if (screen.name === 'lineup') {
    const upd = (selection) => setScreen({ ...screen, selection });
    const blocked = new Set(game.riders.filter((r) => r.teamId === game.playerTeamId && r.lesao > 0).map((r) => r.id));
    body = (
      <LineupScreen
        model={lineupModel(game, screen.index, screen.selection)}
        onToggle={(id) => upd(toggleSelection(screen.selection, id, blocked))}
        onLeader={(id) => upd(setLeader(screen.selection, id, blocked))}
        onSuggest={() => upd(initialSelection(game, screen.index))}
        onConfirm={() => { setLineupDraft({ season: game.season, index: screen.index, selection: screen.selection }); setScreen({ name: 'dashboard' }); }}
        onBack={() => setScreen({ name: 'dashboard' })}
      />
    );
  } else if (screen.name === 'race') {
    body = (
      <RaceScreen
        key={`${game.season}-${screen.index}-${screen.stage ?? 0}`}
        game={game}
        raceIndex={screen.index}
        lineup={screen.lineup}
        onFinish={async (raceState) => {
          const tour = !!game.calendar[screen.index].stages;
          const g = tour ? finishStage(game, screen.index, raceState) : finishRace(game, screen.index, raceState);
          await persist(g);
          setScreen({ name: 'dashboard' });
        }}
      />
    );
  } else if (screen.name === 'stageResult') {
    const m = stageResultModel(game, screen.index, screen.stage);
    body = <StageResultScreen model={m} saveFailed={saveFailed} onNext={() => setScreen({ name: 'dashboard' })} />;
  } else if (screen.name === 'result') {
    body = <ResultScreen model={resultModel(game, screen.index)} saveFailed={saveFailed} onContinue={() => setScreen({ name: 'dashboard' })} />;
  } else {
    body = (
      <SeasonEndScreen
        model={seasonEndModel(game)}
        onNewSeason={async () => {
          const g = newSeason(game);
          await persist(g);
          toDashboard(g);
        }}
        onMenu={() => openMenu('seasonEnd')}
      />
    );
  }
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>{body}</View>
      {game && tabOf(screen.name) ? <TabBar active={tabOf(screen.name)} onSelect={goTab} /> : null}
      <StatusBar style="light" />
    </View>
  );
}
