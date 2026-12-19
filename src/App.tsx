import { useRef, useState } from 'react';
import { Menu } from './screens/Menu';
import { GameScreen } from './screens/GameScreen';
import { SensorsScreen } from './screens/SensorsScreen';
import { RecordScreen } from './screens/RecordScreen';
import { TutorialScreen } from './screens/TutorialScreen';
import { PassSetupScreen } from './screens/PassSetupScreen';
import { WelcomeScreen } from './screens/WelcomeScreen';
import { AdultScreen } from './screens/AdultScreen';
import { Mode, runner } from './engine/runner';
import type { Action } from './engine/actions';
import { groupById } from './engine/lessons';
import { isFirstOpen, markWelcomed } from './engine/storage';
import { BackResult, Layer, openLayer } from './back';

type Screen = 'welcome' | 'menu' | 'game' | 'sensors' | 'record' | 'tutorial' | 'passSetup' | 'adult';
/** Telas que voltam para outra (e não para o menu): as da Área dos adultos. */
const PARENT: Partial<Record<Screen, Screen>> = { record: 'adult', sensors: 'adult' };

export function App() {
  // primeira abertura: boas-vindas (lido antes de o menu gravar qualquer coisa)
  const [screen, setScreen] = useState<Screen>(() => (isFirstOpen() ? 'welcome' : 'menu'));
  /** Peça em que o Aprender abre (vinda do "Treinar" do fim de jogo, do minidesafio ou das boas-vindas). */
  const [learn, setLearn] = useState<Action>();
  const current = useRef<Screen>(screen);
  /** Camada do botão Voltar: existe enquanto a tela não é o menu. */
  const layer = useRef<Layer | null>(null);

  /**
   * Voltar do Android: na partida, pausa (ou continua, se já pausada); fora dela, volta ao
   * menu. No fim do minidesafio, volta ao Aprender.
   */
  const onBack = (): BackResult => {
    if (current.current === 'game') {
      const st = runner.snap.status;
      if (st !== 'over' && st !== 'idle') {
        if (st === 'paused') runner.continuePlay();
        else runner.pause();
        return 'stay';
      }
      runner.stop();
      if (runner.snap.drill) {
        backToLessons();
        return 'stay';
      }
    }
    const parent = PARENT[current.current];
    if (parent) {
      current.current = parent;
      setScreen(parent);
      return 'stay';
    }
    layer.current = null; // o Voltar já tirou a entrada do histórico
    current.current = 'menu';
    setScreen('menu');
    return 'close';
  };

  const go = (next: Screen) => {
    if (next === 'menu') {
      layer.current?.close();
      layer.current = null;
    } else if (!layer.current) layer.current = openLayer(onBack);
    current.current = next;
    setScreen(next);
  };

  const play = (mode: Mode) => {
    // start() roda dentro do toque: libera o áudio no Android/Chrome
    runner.start(mode);
    runner.immersive();
    go('game');
  };

  /** Saiu do minidesafio: de volta ao Aprender, na última lição do grupo. */
  const backToLessons = () => {
    const g = runner.snap.drill && groupById(runner.snap.drill.group);
    setLearn(g ? g.actions[g.actions.length - 1] : undefined);
    go('tutorial');
  };

  if (screen === 'welcome')
    return (
      <WelcomeScreen
        onDone={() => {
          // depois de escolher quem joga, a primeira lição (o Voltar dela leva ao menu)
          markWelcomed();
          setLearn('bop');
          go('tutorial');
        }}
      />
    );
  if (screen === 'game')
    return (
      <GameScreen
        onExit={() => {
          runner.stop();
          if (runner.snap.drill) backToLessons();
          else go('menu');
        }}
        onTrain={(a) => {
          runner.stop();
          setLearn(a);
          go('tutorial');
        }}
        onPlay={play}
      />
    );
  if (screen === 'passSetup')
    return (
      <PassSetupScreen
        onExit={() => go('menu')}
        onStart={(players, set) => {
          runner.startPass(players, set); // dentro do toque: libera o áudio
          runner.immersive();
          go('game');
        }}
      />
    );
  if (screen === 'sensors') return <SensorsScreen onExit={() => go('adult')} />;
  if (screen === 'record') return <RecordScreen onExit={() => go('adult')} />;
  if (screen === 'adult')
    return <AdultScreen onExit={() => go('menu')} onRecord={() => go('record')} onSensors={() => go('sensors')} />;
  if (screen === 'tutorial')
    return (
      <TutorialScreen
        initial={learn}
        onExit={() => go('menu')}
        onDrill={(group) => {
          // dentro do toque: libera o áudio
          runner.startDrill(group);
          runner.immersive();
          go('game');
        }}
      />
    );
  return (
    <Menu
      onPlay={play}
      onPass={() => go('passSetup')}
      onAdult={() => go('adult')}
      onTutorial={() => {
        setLearn(undefined);
        go('tutorial');
      }}
    />
  );
}
