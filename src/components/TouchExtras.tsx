import { useEffect, useRef, useState } from 'react';
import { ACTIONS } from '../engine/actions';
import type { Action } from '../engine/actions';
import { GestureDesc, pieceA11y } from './a11y';
import { GestureHint } from './GestureHint';

/**
 * Cartão de ação por movimento: ícone e barra de progresso do gesto. A instrução
 * (`ACTIONS[a].hint`) aparece embaixo do comando, na partida, onde cabe em letra grande.
 * Sem sensor (ex.: computador), o cartão vira um botão de toque e diz "Toque!".
 * `active` só acende a peça e anima o ícone; a barra mostra `progress` sempre (quem chama
 * passa 0 quando o cartão não é o pedido). Com `demo`, o ícone mostra o movimento mesmo
 * sem o brilho; sem sensor, a mão animada toca o cartão.
 */
export function MotionCard({
  action,
  onAct,
  active,
  demo,
  progress,
  sensor,
}: PieceProps & { action: Action; progress: number; sensor: boolean }) {
  const def = ACTIONS[action];
  return (
    <div className={`piece motion motion-${action} ${active ? 'active' : ''}`}>
      <button
        className={`motion-card ${sensor ? '' : 'tap'}`}
        onPointerDown={(e) => {
          if (sensor) return;
          e.preventDefault();
          onAct();
        }}
        {...pieceA11y(action, sensor ? () => {} : onAct)}
      >
        <span className={`motion-icon ${active || (demo && sensor) ? 'demo' : ''}`}>{def.icon}</span>
        {!sensor && <span className="motion-hint">Toque!</span>}
        <span className="motion-bar">
          <span style={{ width: `${progress * 100}%` }} />
        </span>
        <GestureHint action={action} show={demo && !sensor} tap />
      </button>
      <span className="label" aria-hidden="true">
        {def.word}
      </span>
      <GestureDesc action={action} />
    </div>
  );
}

export interface PieceProps {
  onAct: () => void;
  /** Brilho da peça pedida (o perfil pode desligar): não ligue lógica do gesto a ele. */
  active: boolean;
  /** Mão animada mostrando o gesto (peça que quem joga ainda não sabe; Aprender). */
  demo?: boolean;
}

/** Selfie!: toque no disparador; a lente pisca (só a peça, sem flash de tela inteira). */
export function SelfieCamera({ onAct, active, demo }: PieceProps) {
  const [flash, setFlash] = useState(0);
  return (
    <div className={`piece selfie ${active ? 'active' : ''}`}>
      <button
        className="camera"
        onPointerDown={(e) => {
          e.preventDefault();
          setFlash((f) => f + 1);
          onAct();
        }}
        {...pieceA11y('selfie', onAct)}
      >
        <span className="lens" key={flash} />
        <GestureHint action="selfie" show={demo} />
      </button>
      <span className="label" aria-hidden="true">
        {ACTIONS.selfie.word}
      </span>
      <GestureDesc action="selfie" />
    </div>
  );
}

const HAMMER_GAP_MS = 800;

/** Martela!: 2 toques no prego com até 800 ms entre eles. Um toque só não conta. */
export function HammerNail({ onAct, active, demo }: PieceProps) {
  const last = useRef(-Infinity);
  const [depth, setDepth] = useState(0);
  return (
    <div className={`piece hammer ${active ? 'active' : ''}`}>
      <button
        className="nail-pad"
        onPointerDown={(e) => {
          e.preventDefault();
          const now = e.timeStamp;
          if (now - last.current <= HAMMER_GAP_MS) {
            last.current = -Infinity;
            setDepth(2);
            onAct();
            setTimeout(() => setDepth(0), 250);
          } else {
            last.current = now;
            setDepth(1);
            setTimeout(() => setDepth((d) => (d === 1 ? 0 : d)), HAMMER_GAP_MS);
          }
        }}
        {...pieceA11y('hammer', onAct)}
      >
        <span className="nail" style={{ transform: `translateY(${depth * 12}px)` }} />
        <span className="wood" />
        {depth > 0 && (
          <span className="hammer-hit" key={depth}>
            🔨
          </span>
        )}
        <span className="gesture-badge">{depth === 1 ? '+1!' : '2×'}</span>
        <GestureHint action="hammer" show={demo} />
      </button>
      <span className="label" aria-hidden="true">
        {ACTIONS.hammer.word}
      </span>
      <GestureDesc action="hammer" />
    </div>
  );
}

const SING_HOLD_MS = 350;

/** Canta!: segurar o microfone até o anel tracejado encher (350 ms). */
export function SingMic({ onAct, active, demo }: PieceProps) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<number>();
  const release = () => {
    clearTimeout(timer.current);
    setHolding(false);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <div className={`piece sing ${active ? 'active' : ''}`}>
      <button
        className={`mic ${holding ? 'holding' : ''}`}
        style={{ ['--hold' as string]: `${SING_HOLD_MS}ms` }}
        onPointerDown={(e) => {
          e.preventDefault();
          setHolding(true);
          timer.current = window.setTimeout(() => {
            setHolding(false);
            onAct();
          }, SING_HOLD_MS);
        }}
        onPointerUp={release}
        onPointerLeave={release}
        onPointerCancel={release}
        {...pieceA11y('sing', onAct)}
      >
        🎤
        <svg className="hold-ring" viewBox="0 0 100 100" aria-hidden="true">
          <circle className="hold-track" cx="50" cy="50" r="44" pathLength={1} />
          <circle className="hold-fill" cx="50" cy="50" r="44" pathLength={1} />
        </svg>
        <GestureHint action="sing" show={demo} />
      </button>
      <span className="label" aria-hidden="true">
        {ACTIONS.sing.word}
      </span>
      <GestureDesc action="sing" />
    </div>
  );
}

const GOLF_PX = 60;

/** Tacada!: puxar o taco para trás (esquerda) ≥ 60 px e soltar. */
export function GolfClub({ onAct, active, demo }: PieceProps) {
  const st = useRef({ x0: 0 });
  const [back, setBack] = useState(0);
  const [swing, setSwing] = useState(false);
  const end = () => {
    if (back >= GOLF_PX) {
      setSwing(true);
      onAct();
      setTimeout(() => setSwing(false), 300);
    }
    setBack(0);
  };
  return (
    <div
      className={`piece golf ${active ? 'active' : ''}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        st.current.x0 = e.clientX;
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        setBack(Math.max(0, Math.min(100, st.current.x0 - e.clientX)));
      }}
      onPointerUp={end}
      onPointerCancel={() => setBack(0)}
      {...pieceA11y('golf', onAct)}
    >
      <div className="green">
        <div
          className={`club ${swing ? 'swing' : ''} ${back >= GOLF_PX ? 'ready' : ''}`}
          style={{ transform: swing ? undefined : `rotate(${back * 0.9}deg)` }}
        />
        <div className={`ball ${swing ? 'fly' : ''}`} />
        <span className="gesture-badge" aria-hidden="true">
          ←
        </span>
      </div>
      {/* fora do gramado, que corta o que passa da borda: a mão vai até a esquerda dele */}
      <GestureHint action="golf" show={demo} />
      <span className="label" aria-hidden="true">
        {ACTIONS.golf.word}
      </span>
      <GestureDesc action="golf" />
    </div>
  );
}

const FLICK_PX = 40;
const FLICK_MS = 250;

/** Peteleco!: deslize rápido para cima (≥ 40 px em até 250 ms). Arrastar devagar não conta. */
export function FlickPad({ onAct, active, demo }: PieceProps) {
  const st = useRef({ y0: 0, t0: 0, fired: false });
  const [shot, setShot] = useState(0);
  return (
    <div
      className={`piece flick ${active ? 'active' : ''}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        st.current = { y0: e.clientY, t0: e.timeStamp, fired: false };
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const s = st.current;
        if (s.fired) return;
        if (e.timeStamp - s.t0 > FLICK_MS) {
          // lento demais: recomeça a medir a partir daqui
          s.y0 = e.clientY;
          s.t0 = e.timeStamp;
          return;
        }
        if (s.y0 - e.clientY >= FLICK_PX) {
          s.fired = true;
          setShot((n) => n + 1);
          onAct();
        }
      }}
      {...pieceA11y('flick', onAct)}
    >
      <div className="flick-pad">
        <span className="flick-ball" key={shot} />
        <span className="flick-arrow">⇡</span>
      </div>
      <GestureHint action="flick" show={demo} />
      <span className="label" aria-hidden="true">
        {ACTIONS.flick.word}
      </span>
      <GestureDesc action="flick" />
    </div>
  );
}
