import { useCallback, useEffect, useRef, useState } from 'react';
import { ACTIONS, ALL_ACTIONS, Action, isMotion } from '../engine/actions';
import { runner } from '../engine/runner';
import { addLearned, getActiveId } from '../engine/players';
import { BopButton, PullLever, TwistKnob } from '../components/Pieces';
import {
  FlickPad, GolfClub, HammerNail, MotionCard, SelfieCamera, SingMic,
} from '../components/TouchExtras';
import { BalloonPop, ScrubWindow } from '../components/PopScrub';
import { Emoji } from '../components/a11y';

/** Como fazer cada ação, em linguagem de criança. */
const HOWTO: Record<Action, string> = {
  bop: 'Toque no botão vermelho.',
  twist: 'Coloque o dedo no disco azul e gire, como uma maçaneta.',
  pull: 'Segure a bola amarela e puxe para baixo.',
  selfie: 'Toque na câmera para tirar a foto.',
  hammer: 'Bata 2 vezes no prego, rapidinho.',
  flick: 'Dê um peteleco: deslize o dedo rápido para cima.',
  sing: 'Segure o microfone até a barra encher.',
  shout: 'Grite bem alto perto do tablet!',
  golf: 'Arraste o taco para a esquerda até ficar amarelo e solte.',
  pop: 'Toque 3 vezes no balão, rapidinho, até ele estourar!',
  scrub: 'Esfregue a janela suja com o dedo até aparecer o desenho.',
  drink: 'Segure o tablet e incline bastante, como quem bebe de um copo. Segure um pouquinho.',
  cradle: 'Balance o tablet de um lado para o outro, como quem nina um bebê.',
  answer: 'Gire o tablet de lado, como um volante, e segure.',
  saw: 'Sacuda o tablet para frente e para trás com força, como uma serra.',
};

const usesSensor = (a: Action) => isMotion(a) || a === 'shout';

export function TutorialScreen({ onExit, initial }: { onExit: () => void; initial?: Action }) {
  const [action, setAction] = useState<Action>(initial ?? 'bop');
  const [hits, setHits] = useState(0);
  const [progress, setProgress] = useState(0);
  const [sensor, setSensor] = useState(true);
  const [flash, setFlash] = useState(0);
  // a mão animada mostra o gesto até a primeira tentativa em cada peça
  const [tried, setTried] = useState(false);
  const current = useRef(action);
  const rearm = useRef<number>();

  const success = useCallback((a: Action) => {
    if (a !== current.current) return;
    const audio = runner.audio;
    audio?.actionSfx(a, audio.now, 0.8);
    navigator.vibrate?.(40);
    // acertou aqui: na partida, a peça já não precisa da mão animada (para o perfil ativo)
    addLearned(getActiveId(), a);
    setHits((h) => h + 1);
    setFlash((f) => f + 1);
    setProgress(1);
    // sensores: rearmar para poder repetir
    if (usesSensor(a)) {
      clearTimeout(rearm.current);
      rearm.current = window.setTimeout(() => arm(a), 700);
    }
  }, []);

  const arm = useCallback(
    (a: Action) => {
      setProgress(0);
      if (!usesSensor(a)) return;
      runner.practice(a, setProgress, () => success(a)).then(() => {
        // dá tempo de chegar a 1ª leitura do sensor antes de decidir se há sensor
        setTimeout(() => setSensor(a === 'shout' ? runner.micAvailable : runner.motionAvailable), 600);
      });
    },
    [success],
  );

  const select = async (a: Action) => {
    current.current = a;
    setAction(a);
    setHits(0);
    setTried(false);
    setSensor(true);
    clearTimeout(rearm.current);
    runner.stopPractice();
    const audio = await runner.ensureAudio();
    audio.voice(a, audio.now + 0.05);
    arm(a);
  };

  useEffect(
    () => () => {
      clearTimeout(rearm.current);
      runner.endPractice();
    },
    [],
  );

  // veio do "Treinar" do fim de jogo: fala o comando, arma o sensor e mostra o chip
  // (só na montagem)
  useEffect(() => {
    if (!initial) return;
    select(initial);
    document.querySelector('.tut-chip.on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, []);

  const p = { onAct: () => success(action), active: true, demo: !tried };
  const piece = (() => {
    switch (action) {
      case 'bop':
        return <BopButton onBop={p.onAct} active demo={p.demo} />;
      case 'twist':
        return <TwistKnob onTwist={p.onAct} active demo={p.demo} />;
      case 'pull':
        return <PullLever onPull={p.onAct} active demo={p.demo} />;
      case 'selfie':
        return <SelfieCamera {...p} />;
      case 'hammer':
        return <HammerNail {...p} />;
      case 'sing':
        return <SingMic {...p} />;
      case 'golf':
        return <GolfClub {...p} />;
      case 'pop':
        return <BalloonPop {...p} />;
      case 'scrub':
        return <ScrubWindow {...p} />;
      case 'flick':
        return <FlickPad {...p} />;
      default:
        return <MotionCard action={action} {...p} progress={progress} sensor={sensor} />;
    }
  })();

  const def = ACTIONS[action];

  return (
    <main className="tutorial">
      <header className="hud">
        <button className="chip" onClick={onExit}>
          <Emoji>←</Emoji> Voltar
        </button>
        <h2>
          <Emoji>🎓</Emoji> Aprender
        </h2>
        <span className="tut-hits">
          <Emoji>✅</Emoji>
          <span className="sr-only">Acertos:</span> {hits}
        </span>
      </header>

      <nav className="tut-list" aria-label="Ações">
        {ALL_ACTIONS.map((a) => (
          <button
            key={a}
            className={`tut-chip cmd-${a} ${a === action ? 'on' : ''}`}
            aria-pressed={a === action}
            onClick={() => select(a)}
          >
            <span aria-hidden="true">{ACTIONS[a].icon}</span>
            <span className="tut-chip-word">{ACTIONS[a].word}</span>
          </button>
        ))}
      </nav>

      <section className="tut-stage">
        <h3 className={`tut-word cmd-${action}`} key={`w${flash}`}>
          <Emoji>{def.icon}</Emoji> {def.word}
        </h3>
        <p className="tut-howto">{HOWTO[action]}</p>
        {usesSensor(action) && !sensor && (
          <p className="tut-warn">
            {action === 'shout'
              ? 'Microfone não permitido: no jogo este cartão vira um botão de toque.'
              : 'Sensor de movimento indisponível: no jogo este cartão vira um botão de toque.'}
          </p>
        )}
        <div className="tut-piece" onPointerDownCapture={() => setTried(true)}>
          {piece}
        </div>
        <button
          className="chip"
          onClick={async () => {
            const audio = await runner.ensureAudio();
            audio.voice(action, audio.now + 0.05);
          }}
        >
          <Emoji>🔊</Emoji> Ouvir comando
        </button>
      </section>
    </main>
  );
}
