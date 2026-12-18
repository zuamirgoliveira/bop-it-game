import { useRef, useState } from 'react';
import { Menu } from './screens/Menu';
import { GameScreen } from './screens/GameScreen';
import { SensorsScreen } from './screens/SensorsScreen';
import { RecordScreen } from './screens/RecordScreen';
import { TutorialScreen } from './screens/TutorialScreen';
import { PassSetupScreen } from './screens/PassSetupScreen';
import { Mode, runner } from './engine/runner';
import type { Action } from './engine/actions';
import { BackResult, Layer, openLayer } from './back';

type Screen = 'menu' | 'game' | 'sensors' | 'record' | 'tutorial' | 'passSetup';

export function App() {
  const [screen, setScreen] = useState<Screen>('menu');
  /** Peça em que o Aprender abre (vinda do "Treinar" do fim de jogo). */
  const [learn, setLearn] = useState<Action>();
  const current = useRef<Screen>('menu');
  /** Camada do botão Voltar: existe enquanto a tela não é o menu. */
  const layer = useRef<Layer | null>(null);

  /** Voltar do Android: na partida, pausa (ou continua, se já pausada); fora dela, volta ao menu. */
  const onBack = (): BackResult => {
    if (current.current === 'game') {
      const st = runner.snap.status;
      if (st !== 'over' && st !== 'idle') {
        if (st === 'paused') runner.continuePlay();
        else runner.pause();
        return 'stay';
      }
      runner.stop();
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

  if (screen === 'game')
    return (
      <GameScreen
        onExit={() => {
          runner.stop();
          go('menu');
        }}
        onTrain={(a) => {
          runner.stop();
          setLearn(a);
          go('tutorial');
        }}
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
  if (screen === 'sensors') return <SensorsScreen onExit={() => go('menu')} />;
  if (screen === 'record') return <RecordScreen onExit={() => go('menu')} />;
  if (screen === 'tutorial') return <TutorialScreen initial={learn} onExit={() => go('menu')} />;
  return (
    <Menu
      onPlay={play}
      onPass={() => go('passSetup')}
      onSensors={() => go('sensors')}
      onRecord={() => go('record')}
      onTutorial={() => {
        setLearn(undefined);
        go('tutorial');
      }}
    />
  );
}
