import React, { useCallback, useEffect, useState } from 'react';
import { Alert, BackHandler, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts, BarlowCondensed_600SemiBold, BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed';
import RaceScreen from './src/ui/RaceScreen';
import { FadeIn } from './src/ui/kit';
import HomeScreen from './src/ui/HomeScreen';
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
import { startGame, startSeason, acceptOffer, finishRace, newSeason, isSeasonOver, currentRace, closeSummer } from './src/game';
import { dashboardModel, briefingModel, resultModel, seasonEndModel, lineupModel, initialSelection, toggleSelection, setLeader, rosterModel, setFocus, allAuto, preseasonModel, offersModel, marketModel, calendarModel, standingsModel, financeModel } from './src/ui/viewmodel';
import { saveGame, loadStatus } from './src/ui/storage';
import { createSession, simulateRace } from './src/ui/session';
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
  const [saved, setSaved] = useState(null); // jogo gravado (ou null)
  const [outdated, setOutdated] = useState(false); // havia gravação de uma versão antiga
  const [game, setGame] = useState(null);
  const [screen, setScreen] = useState({ name: 'home' });
  const [saveFailed, setSaveFailed] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [marketNote, setMarketNote] = useState(null);

  useEffect(() => {
    loadStatus().then(({ game: g, outdated: old }) => {
      setSaved(g);
      setOutdated(old);
      setBoot(true);
    });
  }, []);

  const persist = useCallback(async (g) => {
    setGame(g);
    setSaved(g);
    setSaveFailed(!(await saveGame(g)));
  }, []);

  const toHome = () => setScreen({ name: 'home' });
  // Menu de gestão: guarda o ecrã de origem para o "Voltar".
  const openMenu = (from) => setScreen({ name: 'menu', from });
  const toDashboard = (g) => setScreen({ name: g.finance.dismissed ? 'offers' : g.finance.preseason ? 'preseason' : isSeasonOver(g) ? 'seasonEnd' : 'dashboard' });

  // Botão "voltar" do Android: sai da corrida (com confirmação) ou volta ao menu; no resultado não faz nada.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (screen.name === 'race') confirmar('Abandonar a corrida?', 'Perdes esta corrida; o resto do jogo fica como estava.', () => setScreen({ name: 'dashboard' }));
      else if (['calendar', 'standings', 'finance'].includes(screen.name) || ((screen.name === 'market' || screen.name === 'plantel') && screen.from)) setScreen({ name: 'menu', from: screen.from });
      else if (screen.name === 'menu') toDashboard(game);
      else if (screen.name === 'market') setScreen({ name: 'preseason' });
      else if (screen.name === 'preseason' || screen.name === 'offers') toHome();
      else if (screen.name === 'plantel') setScreen({ name: 'dashboard' });
      else if (screen.name === 'lineup') setScreen({ name: 'briefing', index: screen.index });
      else if (screen.name === 'briefing') setScreen({ name: 'dashboard' });
      else if (screen.name === 'dashboard' || screen.name === 'seasonEnd') toHome();
      else if (screen.name === 'home') return false;
      return true;
    });
    return () => sub.remove();
  }, [screen, game]);

  if (!loaded || !boot) return null;

  const novoJogo = () => {
    const iniciar = () => {
      const g = startGame(Math.floor(Math.random() * 1e6) + 1);
      persist(g);
      setOutdated(false);
      setScreen({ name: 'preseason' });
    };
    if (saved) confirmar('Começar um novo jogo?', 'O jogo gravado é apagado.', iniciar);
    else iniciar();
  };
  const continuar = () => {
    setGame(saved);
    toDashboard(saved);
  };

  let body;
  if (screen.name === 'home' || !game) {
    body = <HomeScreen summary={saved ? resumo(saved) : null} outdated={outdated && !saved} onContinue={continuar} onNew={novoJogo} />;
  } else if (screen.name === 'preseason') {
    body = <PreseasonScreen model={preseasonModel(game)} onMarket={() => setScreen({ name: 'market' })} onMenu={() => openMenu('preseason')} onStart={async (level, objectiveLevels) => { await persist(startSeason(game, level, objectiveLevels)); setScreen({ name: 'dashboard' }); }} />;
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
    body = <BriefingScreen model={briefingModel(game, screen.index)} onStart={() => setScreen({ name: 'lineup', index: screen.index, selection: initialSelection(game, screen.index) })} onBack={() => setScreen({ name: 'dashboard' })} />;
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
            const sess = createSession({ seed: raceSeed(base, screen.index), course: courseById(base.calendar[screen.index].courseId), field: raceField(base, screen.index, screen.selection) });
            const g = finishRace(base, screen.index, simulateRace(sess));
            await persist(g);
            setSimulating(false);
            setScreen({ name: 'result', index: screen.index });
          }, 50);
        }}
        onStart={() => { const fechado = closeSummer(game); if (fechado !== game) persist(fechado); setScreen({ name: 'race', index: screen.index, lineup: screen.selection }); }}
        onBack={() => setScreen({ name: 'briefing', index: screen.index })}
      />
    );
  } else if (screen.name === 'race') {
    body = (
      <RaceScreen
        key={`${game.season}-${screen.index}`}
        game={game}
        raceIndex={screen.index}
        lineup={screen.lineup}
        onFinish={async (raceState) => {
          const g = finishRace(game, screen.index, raceState);
          await persist(g);
          setScreen({ name: 'result', index: screen.index });
        }}
      />
    );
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
      <FadeIn key={screen.name} style={{ flex: 1 }}>{body}</FadeIn>
      <StatusBar style="light" />
    </>
  );
}
