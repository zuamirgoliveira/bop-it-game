import { useEffect, useRef, useState } from 'react';
import { Menu } from './screens/Menu';
import { GameScreen } from './screens/GameScreen';
import { SensorsScreen } from './screens/SensorsScreen';
import { RecordScreen } from './screens/RecordScreen';
import { TutorialScreen } from './screens/TutorialScreen';
import { PassSetupScreen } from './screens/PassSetupScreen';
import { WelcomeScreen } from './screens/WelcomeScreen';
import { AdultScreen } from './screens/AdultScreen';
import { AlbumScreen } from './screens/AlbumScreen';
import { Mode, runner } from './engine/runner';
import type { Action } from './engine/actions';
import { groupById } from './engine/lessons';
import { isFirstOpen, markWelcomed } from './engine/storage';
import { markMicAsked, micNeedsIntro, watchMicIntro } from './engine/mic';
import { activeProfile } from './engine/players';
import { tuningOf } from './engine/tuning';
import { BackResult, Layer, openLayer } from './back';
import { useDialogLayer } from './components/Dialog';
import { MicIntro } from './components/MicIntro';

type Screen = 'welcome' | 'menu' | 'game' | 'sensors' | 'record' | 'tutorial' | 'passSetup' | 'adult' | 'album';
/** Telas que voltam para outra (e não para o menu): as da Área dos adultos. */
const PARENT: Partial<Record<Screen, Screen>> = { record: 'adult', sensors: 'adult' };

export function App() {
  // primeira abertura: boas-vindas (lido antes de o menu gravar qualquer coisa)
  const [screen, setScreen] = useState<Screen>(() => (isFirstOpen() ? 'welcome' : 'menu'));
  /** Peça em que o Aprender abre (vinda do "Treinar" do fim de jogo, do minidesafio ou das boas-vindas). */
  const [learn, setLearn] = useState<Action>();
  /** O modo da tela de escolha dos jogadores: o Passa!, o Revezamento ou o Cooperativo. */
  const [passKind, setPassKind] = useState<'passa' | 'revez' | 'coop'>('passa');
  const current = useRef<Screen>(screen);
  /** Camada do botão Voltar: existe enquanto a tela não é o menu. */
  const layer = useRef<Layer | null>(null);
  /** O Android ainda vai perguntar sobre o microfone: antes, a explicação (pré-permissão). */
  const [micIntro, setMicIntro] = useState(false);
  useEffect(() => watchMicIntro(setMicIntro), []);
  // Alto contraste: tudo maior, menos no Aprender, que precisa caber inteiro na tela (styles.css)
  useEffect(() => {
    document.documentElement.classList.toggle('tela-aprender', screen === 'tutorial');
  }, [screen]);
  const checkMic = () => void micNeedsIntro().then(setMicIntro);
  /** Explicação aberta: o que começar depois, com ou sem o microfone. */
  const micAsk = useDialogLayer<{ begin: (mic: boolean) => void }>();
  /** Começa algo que pede o microfone; se o Android ainda vai perguntar, explica antes. */
  const withMic = (usesMic: boolean, begin: (mic: boolean) => void) => {
    if (usesMic && micIntro) micAsk.show({ begin });
    else begin(true);
  };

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
      checkMic(); // quem dispensou o pedido do Android vê a explicação de novo
    } else if (!layer.current) layer.current = openLayer(onBack);
    current.current = next;
    setScreen(next);
  };

  const play = (mode: Mode) =>
    // no Ação, o microfone do Grita! (menos para quem joga sem mexer o tablet)
    withMic(mode === 'acao' && !tuningOf(activeProfile()).touchOnly, (mic) => {
      // start() roda dentro do toque: libera o áudio no Android/Chrome
      runner.start(mode, { mic });
      runner.immersive();
      go('game');
    });

  /** Saiu do minidesafio: de volta ao Aprender, na última lição do grupo. */
  const backToLessons = () => {
    const g = runner.snap.drill && groupById(runner.snap.drill.group);
    setLearn(g ? g.actions[g.actions.length - 1] : undefined);
    go('tutorial');
  };

  /** A tela da vez (a explicação do microfone vem por cima de qualquer uma). */
  const view = () => {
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
          kind={passKind}
          onExit={() => go('menu')}
          onStart={(players, set) =>
            // o Cooperativo só tem peças de toque: nem pergunta sobre o microfone
            withMic(passKind !== 'coop' && set === 'acao', (mic) => {
              // dentro do toque: libera o áudio
              if (passKind === 'coop') runner.startCoop([players[0], players[1]]);
              else if (passKind === 'revez') runner.startRelay(players, set, { mic });
              else runner.startPass(players, set, { mic });
              runner.immersive();
              go('game');
            })
          }
        />
      );
    if (screen === 'album') return <AlbumScreen onExit={() => go('menu')} />;
    if (screen === 'sensors') return <SensorsScreen onExit={() => go('adult')} />;
    if (screen === 'record') return <RecordScreen onExit={() => go('adult')} />;
    if (screen === 'adult')
      return <AdultScreen onExit={() => go('menu')} onRecord={() => go('record')} onSensors={() => go('sensors')} />;
    if (screen === 'tutorial')
      return (
        <TutorialScreen
          initial={learn}
          onExit={() => go('menu')}
          onDrill={(group) =>
            withMic(!!groupById(group)?.actions.includes('shout') && !tuningOf(activeProfile()).touchOnly, (mic) => {
              // dentro do toque: libera o áudio
              runner.startDrill(group, { mic });
              runner.immersive();
              go('game');
            })
          }
        />
      );
    return (
      <Menu
        onPlay={play}
        onPass={() => {
          setPassKind('passa');
          go('passSetup');
        }}
        onTogether={(k) => {
          setPassKind(k);
          go('passSetup');
        }}
        onAdult={() => go('adult')}
        onTutorial={() => {
          setLearn(undefined);
          go('tutorial');
        }}
        onAlbum={() => go('album')}
      />
    );
  };

  return (
    <>
      {view()}
      {micAsk.value && (
        <MicIntro
          onGo={() => {
            const { begin } = micAsk.value!;
            markMicAsked();
            setMicIntro(false);
            begin(true); // dentro do toque: o pedido do Android vem logo depois
            micAsk.hide();
          }}
          onSkip={() => {
            const { begin } = micAsk.value!;
            begin(false);
            micAsk.hide();
          }}
        />
      )}
    </>
  );
}
