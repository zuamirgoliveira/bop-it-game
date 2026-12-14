import { useState } from 'react';
import { Menu } from './screens/Menu';
import { GameScreen } from './screens/GameScreen';
import { SensorsScreen } from './screens/SensorsScreen';
import { RecordScreen } from './screens/RecordScreen';
import { TutorialScreen } from './screens/TutorialScreen';
import { Mode, runner } from './engine/runner';

type Screen = 'menu' | 'game' | 'sensors' | 'record' | 'tutorial';

export function App() {
  const [screen, setScreen] = useState<Screen>('menu');

  const play = (mode: Mode) => {
    // start() roda dentro do toque: libera o áudio no Android/Chrome
    runner.start(mode);
    document.documentElement.requestFullscreen?.().catch(() => {});
    setScreen('game');
  };

  if (screen === 'game')
    return (
      <GameScreen
        onExit={() => {
          runner.stop();
          setScreen('menu');
        }}
      />
    );
  if (screen === 'sensors') return <SensorsScreen onExit={() => setScreen('menu')} />;
  if (screen === 'record') return <RecordScreen onExit={() => setScreen('menu')} />;
  if (screen === 'tutorial') return <TutorialScreen onExit={() => setScreen('menu')} />;
  return <Menu onPlay={play} onSensors={() => setScreen('sensors')} onRecord={() => setScreen('record')}
      onTutorial={() => setScreen('tutorial')}
    />;
}
