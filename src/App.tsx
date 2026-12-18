import { useState } from 'react';
import { Menu } from './screens/Menu';
import { GameScreen } from './screens/GameScreen';
import { SensorsScreen } from './screens/SensorsScreen';
import { RecordScreen } from './screens/RecordScreen';
import { TutorialScreen } from './screens/TutorialScreen';
import { PassSetupScreen } from './screens/PassSetupScreen';
import { Mode, runner } from './engine/runner';
import type { Action } from './engine/actions';

type Screen = 'menu' | 'game' | 'sensors' | 'record' | 'tutorial' | 'passSetup';

/** Tela cheia e, com ela concedida, a orientação travada. Chamar dentro do toque. */
function enterGame() {
  const fs = document.fullscreenElement ? undefined : document.documentElement.requestFullscreen?.();
  Promise.resolve(fs)
    .catch(() => {})
    .then(() => runner.lockOrientation());
}

export function App() {
  const [screen, setScreen] = useState<Screen>('menu');
  /** Peça em que o Aprender abre (vinda do "Treinar" do fim de jogo). */
  const [learn, setLearn] = useState<Action>();

  const play = (mode: Mode) => {
    // start() roda dentro do toque: libera o áudio no Android/Chrome
    runner.start(mode);
    enterGame();
    setScreen('game');
  };

  if (screen === 'game')
    return (
      <GameScreen
        onExit={() => {
          runner.stop();
          setScreen('menu');
        }}
        onTrain={(a) => {
          runner.stop();
          setLearn(a);
          setScreen('tutorial');
        }}
      />
    );
  if (screen === 'passSetup')
    return (
      <PassSetupScreen
        onExit={() => setScreen('menu')}
        onStart={(players, set) => {
          runner.startPass(players, set); // dentro do toque: libera o áudio
          enterGame();
          setScreen('game');
        }}
      />
    );
  if (screen === 'sensors') return <SensorsScreen onExit={() => setScreen('menu')} />;
  if (screen === 'record') return <RecordScreen onExit={() => setScreen('menu')} />;
  if (screen === 'tutorial') return <TutorialScreen initial={learn} onExit={() => setScreen('menu')} />;
  return <Menu onPlay={play} onPass={() => setScreen('passSetup')} onSensors={() => setScreen('sensors')} onRecord={() => setScreen('record')}
      onTutorial={() => {
        setLearn(undefined);
        setScreen('tutorial');
      }}
    />;
}
