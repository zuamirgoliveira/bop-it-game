import { useEffect, useSyncExternalStore } from 'react';
import { ACTIONS, ALL_ACTIONS, Action } from '../engine/actions';
import { runner } from '../engine/runner';
import { BopButton, PullLever, TwistKnob } from '../components/Pieces';
import {
  FlickPad, GolfClub, HammerNail, MotionCard, SelfieCamera, SingMic,
} from '../components/TouchExtras';
import { BalloonPop, ScrubWindow } from '../components/PopScrub';

const FAIL_TEXT = {
  wrong: 'Ops! Era',
  timeout: 'Demorou! Era',
  early: 'Calma! Espere o comando',
};

export function GameScreen({ onExit }: { onExit: () => void }) {
  const s = useSyncExternalStore(runner.subscribe, runner.getSnapshot);
  const input = (a: Action) => runner.input(a);

  // teclado (para testes no computador)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      for (const [a, def] of Object.entries(ACTIONS))
        if (def.key.includes(e.key.toLowerCase()) || def.key.includes(e.key) || def.key.includes(e.code)) {
          e.preventDefault();
          runner.input(a as Action);
          return;
        }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const cmd = s.command ? ACTIONS[s.command] : null;

  return (
    <main className="game">
      <header className="hud">
        <button className="chip" onClick={onExit} aria-label="Sair">
          ✕
        </button>
        <div className="score">{s.score}</div>
        <div className="best">🏆 {s.best}</div>
      </header>

      <div className="callout" key={s.commandId}>
        {s.status === 'countin' && <span className="ready">Prepare-se…</span>}
        {cmd && (
          <span className={`cmd cmd-${s.command}`}>
            <span className="cmd-icon">{cmd.icon}</span>
            {cmd.word}
          </span>
        )}
      </div>

      <section className={`board ${s.mode === 'acao' ? 'all' : ''}`}>
        {(s.mode === 'acao' ? ALL_ACTIONS : s.pool).map((a) => {
          const p = { onAct: () => input(a), active: s.command === a };
          // modo Ação: peça ainda não liberada fica apagada e não reage ao toque
          const locked = s.mode === 'acao' && !s.pool.includes(a);
          const piece = (() => {
          switch (a) {
            case 'twist':
              return <TwistKnob key={a} onTwist={p.onAct} active={p.active} />;
            case 'bop':
              return <BopButton key={a} onBop={p.onAct} active={p.active} />;
            case 'pull':
              return <PullLever key={a} onPull={p.onAct} active={p.active} />;
            case 'selfie':
              return <SelfieCamera key={a} {...p} />;
            case 'hammer':
              return <HammerNail key={a} {...p} />;
            case 'sing':
              return <SingMic key={a} {...p} />;
            case 'golf':
              return <GolfClub key={a} {...p} />;
            case 'pop':
              return <BalloonPop key={a} {...p} />;
            case 'scrub':
              return <ScrubWindow key={a} {...p} />;
            case 'flick':
              return <FlickPad key={a} {...p} />;
            case 'drink':
            case 'cradle':
            case 'answer':
            case 'saw':
              return (
                <MotionCard key={a} action={a} {...p} progress={s.motionProgress} sensor={s.motionAvailable} />
              );
            case 'shout':
              return <MotionCard key={a} action={a} {...p} progress={s.motionProgress} sensor={s.micAvailable} />;
          }
          })();
          return (
            <div key={a} className={`slot ${locked ? 'locked' : ''}`} aria-disabled={locked || undefined}>
              {piece}
            </div>
          );
        })}
      </section>

      {s.status === 'over' && s.fail && (
        <div className="overlay">
          <div className="card">
            <p className="fail">
              {FAIL_TEXT[s.fail.reason]}
              {s.fail.reason !== 'early' && s.fail.expected && <strong> {ACTIONS[s.fail.expected].word}</strong>}
            </p>
            <p className="final">{s.score} pontos</p>
            {s.newRecord && <p className="record">🎉 Novo recorde!</p>}
            <div className="row">
              <button className="big" onClick={() => runner.start(s.mode)}>
                Jogar de novo
              </button>
              <button className="chip" onClick={onExit}>
                Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
