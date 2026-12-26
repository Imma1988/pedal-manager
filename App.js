import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, BackHandler, Platform } from 'react-native';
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
import MenuScreen from './src/ui/MenuScreen';
import CalendarScreen from './src/ui/CalendarScreen';
import StandingsScreen from './src/ui/StandingsScreen';
import FinanceScreen from './src/ui/FinanceScreen';
import { sellRider, negotiateBuy, negotiateRenew } from './src/market';
import DashboardScreen from './src/ui/DashboardScreen';
import ResultScreen from './src/ui/ResultScreen';
import SeasonEndScreen from './src/ui/SeasonEndScreen';
import { startGame, startSeason, acceptOffer, finishRace, finishStage, stageIndexOf, newSeason, isSeasonOver, currentRace, closeSummer } from './src/game';
import { dashboardModel, briefingModel, resultModel, seasonEndModel, lineupModel, initialSelection, toggleSelection, setLeader, rosterModel, setFocus, allAuto, preseasonModel, teamChoiceModel, startListModel, stageResultModel, offersModel, marketModel, calendarModel, standingsModel, financeModel } from './src/ui/viewmodel';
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
  // Menu de gestão: guarda o ecrã de origem para o "Voltar".
  const openMenu = (from) => { setMenuNote(null); setScreen({ name: 'menu', from }); };
  const toDashboard = (g) => setScreen({ name: g.finance.dismissed ? 'offers' : g.finance.preseason ? 'preseason' : isSeasonOver(g) ? 'seasonEnd' : 'dashboard' });

  // Botão "voltar" do Android: sai da corrida (com confirmação) ou volta ao menu; no resultado não faz nada.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (screen.name === 'race') confirmar('Abandonar a corrida?', 'Perdes esta corrida; o resto do jogo fica como estava.', () => setScreen({ name: 'dashboard' }));
      else if (['calendar', 'standings', 'finance'].includes(screen.name) || ((screen.name === 'market' || screen.name === 'plantel') && screen.from)) setScreen({ name: 'menu', from: screen.from });
      else if (screen.name === 'menu') toDashboard(game);
      else if (screen.name === 'market') setScreen({ name: 'preseason' });
      else if (screen.name === 'preseason' || screen.name === 'offers' || screen.name === 'teamSelect' || screen.name === 'saves') toHome();
      else if (screen.name === 'plantel') setScreen({ name: 'dashboard' });
      else if (screen.name === 'lineup') setScreen({ name: 'briefing', index: screen.index });
      else if (screen.name === 'startList') setScreen({ name: 'briefing', index: screen.index });
      else if (screen.name === 'briefing') setScreen({ name: 'dashboard' });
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
    setScreen({ name: 'teamSelect', seed: Math.floor(Math.random() * 1e6) + 1 });
  };
  const abrir = (id) => {
    const it = saves.find((x) => x.id === id);
    if (!it?.game) return;
    slotRef.current = id;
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
    body = <MarketScreen model={marketModel(game)} note={marketNote} onPropose={({ kind, id, years, offer }) => { const res = kind === 'renew' ? negotiateRenew(game, id, years, offer) : negotiateBuy(game, id, offer, years); const nome = game.riders.find((r) => r.id === id)?.name; setMarketNote(res.accepted ? `${nome} aceitou a proposta.` : res.reason); persist(res.game); }} onSell={(id) => { setMarketNote(null); persist(sellRider(game, id)); }} onBack={() => { setMarketNote(null); screen.from ? setScreen({ name: 'menu', from: screen.from }) : setScreen({ name: 'preseason' }); }} />;
  } else if (screen.name === 'menu') {
    body = (
      <MenuScreen
        marketOpen={marketModel(game).open}
        onPlantel={() => setScreen({ name: 'plantel', from: screen.from })}
        onCalendar={() => setScreen({ name: 'calendar', from: screen.from })}
        onMarket={() => setScreen({ name: 'market', from: screen.from })}
        onFinance={() => setScreen({ name: 'finance', from: screen.from })}
        onStandings={() => setScreen({ name: 'standings', from: screen.from })}
        onNewGame={novoJogo}
        onCopy={copiar}
        onSaves={() => setScreen({ name: 'saves', from: 'menu' })}
        note={menuNote}
        onBack={() => (screen.from ? setScreen({ name: screen.from }) : toDashboard(game))}
      />
    );
  } else if (screen.name === 'calendar') {
    body = <CalendarScreen model={calendarModel(game)} season={game.season} onBack={() => setScreen({ name: 'menu', from: screen.from })} />;
  } else if (screen.name === 'standings') {
    body = <StandingsScreen model={standingsModel(game)} season={game.season} onBack={() => setScreen({ name: 'menu', from: screen.from })} />;
  } else if (screen.name === 'finance') {
    body = <FinanceScreen model={financeModel(game)} season={game.season} onBack={() => setScreen({ name: 'menu', from: screen.from })} />;
  } else if (screen.name === 'offers') {
    body = <OffersScreen model={offersModel(game)} onAccept={async (id) => { await persist(acceptOffer(game, id)); setScreen({ name: 'preseason' }); }} />;
  } else if (screen.name === 'dashboard') {
    body = <DashboardScreen model={dashboardModel(game)} onPlay={() => setScreen({ name: 'briefing', index: currentRace(game).index })} onSeasonEnd={() => setScreen({ name: 'seasonEnd' })} onPlantel={() => setScreen({ name: 'plantel' })} onMenu={() => openMenu('dashboard')} />;
  } else if (screen.name === 'plantel') {
    body = <PlantelScreen model={rosterModel(game)} onFocus={(id, f) => persist(setFocus(game, id, f))} onAllAuto={() => persist(allAuto(game))} onBack={() => (screen.from ? setScreen({ name: 'menu', from: screen.from }) : setScreen({ name: 'dashboard' }))} />;
  } else if (screen.name === 'briefing') {
    const entry = game.calendar[screen.index];
    // Simula (com as ordens por omissão) a etapa atual ou o resto da volta; "A simular…" aparece antes de o motor ocupar o fio.
    const simular = (tour) => {
      setSimulating(true);
      setTimeout(async () => {
        const base = closeSummer(game);
        const si = stageIndexOf(entry);
        const g = tour ? simulateTour(base, screen.index) : simulateStage(base, screen.index);
        await persist(g);
        setSimulating(false);
        setScreen(tour ? { name: 'result', index: screen.index } : { name: 'stageResult', index: screen.index, stage: si });
      }, 50);
    };
    const stageNext = entry.stages ? stageIndexOf(entry) : 0;
    body = <BriefingScreen model={briefingModel(game, screen.index)} busy={simulating} onSimStage={() => simular(false)} onSimTour={() => simular(true)} onStart={() => (stageNext > 0 ? (() => { const fechado = closeSummer(game); if (fechado !== game) persist(fechado); setScreen({ name: 'race', index: screen.index, lineup: undefined, stage: stageNext }); })() : setScreen({ name: 'lineup', index: screen.index, selection: initialSelection(game, screen.index) }))} onBack={() => setScreen({ name: 'dashboard' })} onStartList={() => setScreen({ name: 'startList', index: screen.index })} />;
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
        simulating={simulating}
        onSimulate={() => {
          setSimulating(true);
          // Dá um instante ao ecrã para mostrar "A simular…" antes de o motor ocupar o fio.
          setTimeout(async () => {
            const base = closeSummer(game);
            const tour = !!base.calendar[screen.index].stages;
            const sess = tour ? null : createSession({ seed: raceSeed(base, screen.index), course: courseById(base.calendar[screen.index].courseId), field: raceField(base, screen.index, screen.selection), playerTeamId: base.playerTeamId });
            const g = tour ? simulateStage(base, screen.index, screen.selection) : finishRace(base, screen.index, simulateRace(sess));
            await persist(g);
            setSimulating(false);
            setScreen(tour ? { name: 'stageResult', index: screen.index, stage: 0 } : { name: 'result', index: screen.index });
          }, 50);
        }}
        onStart={() => { const fechado = closeSummer(game); if (fechado !== game) persist(fechado); setScreen({ name: 'race', index: screen.index, lineup: screen.selection, stage: 0 }); }}
        onBack={() => setScreen({ name: 'briefing', index: screen.index })}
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
          const si = stageIndexOf(game.calendar[screen.index]);
          const g = tour ? finishStage(game, screen.index, raceState) : finishRace(game, screen.index, raceState);
          await persist(g);
          setScreen(tour ? { name: 'stageResult', index: screen.index, stage: si } : { name: 'result', index: screen.index });
        }}
      />
    );
  } else if (screen.name === 'stageResult') {
    const m = stageResultModel(game, screen.index, screen.stage);
    body = <StageResultScreen model={m} saveFailed={saveFailed} onNext={() => setScreen(m.isLast ? { name: 'result', index: screen.index } : { name: 'briefing', index: screen.index })} />;
  } else if (screen.name === 'result') {
    body = <ResultScreen model={resultModel(game, screen.index)} saveFailed={saveFailed} last={isSeasonOver(game)} onContinue={() => toDashboard(game)} />;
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
    <>
      {body}
      <StatusBar style="light" />
    </>
  );
}
