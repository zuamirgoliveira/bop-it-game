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

/** Selfie!: toque na câmera; a lente pisca (só ela, sem flash de tela inteira) e a câmera
 *  afunda um pouco, como um botão. */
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
        <svg className="toy" viewBox="0 0 100 100" aria-hidden="true">
          <ellipse className="drop" cx="50" cy="90" rx="38" ry="4.5" />
          <g className="camera-body">
            <rect className="f-shade o" x="27" y="17" width="26" height="17" rx="4" />
            <rect className="f-c o" x="9" y="26" width="82" height="58" rx="13" />
            <path className="gloss" d="M19 35 H61" />
            <circle className="lens-ring o" cx="50" cy="57" r="22" />
            <circle className="lens-dark" cx="50" cy="57" r="14" />
            <circle className="lens-glass" key={flash} cx="50" cy="57" r="7.5" />
            <circle className="spark" cx="45" cy="52" r="3" />
            <rect className="flash-win o" x="71" y="33" width="11" height="7.5" rx="2" />
          </g>
        </svg>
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

/** Martela!: 2 toques no prego com até 800 ms entre eles. Um toque só não conta. O prego
 *  afunda um pouco a cada toque e o martelo bate; a dica "2×" vira "+1!" depois do 1º. */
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
        <svg className="toy" viewBox="0 0 100 100" aria-hidden="true">
          <ellipse className="drop" cx="50" cy="94" rx="40" ry="4.5" />
          <g className="nail" style={{ transform: `translateY(${depth * 7}px)` }}>
            <rect className="f-c o" x="45" y="27" width="10" height="40" />
            <ellipse className="f-light o" cx="50" cy="27" rx="22" ry="8" />
            <ellipse className="nail-shine" cx="43" cy="25" rx="8" ry="2.4" />
          </g>
          <rect className="wood o" x="8" y="58" width="84" height="32" rx="6" />
          <path className="grain" d="M16 69 H45 M56 79 H84 M22 82 H39" />
        </svg>
        {depth > 0 && (
          // o martelo acompanha o prego: a cabeça bate onde ele está (7% mais fundo a cada toque)
          <svg className="hammer-hit" key={depth} viewBox="0 0 60 60" aria-hidden="true" style={{ top: `${depth * 7 - 12}%` }}>
            <path className="hammer-handle-o" d="M52 52 L23 23" />
            <path className="hammer-handle" d="M52 52 L23 23" />
            <rect className="hammer-head o" x="6" y="13" width="30" height="15" rx="3" transform="rotate(-45 21 20.5)" />
          </svg>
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

/** Canta!: segurar o microfone até o anel em volta dele encher (350 ms). */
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
        <svg className="toy" viewBox="0 0 100 100" aria-hidden="true">
          <circle className="hold-track" cx="50" cy="50" r="46" pathLength={1} />
          <circle className="hold-fill" cx="50" cy="50" r="46" pathLength={1} transform="rotate(-90 50 50)" />
          <ellipse className="drop" cx="50" cy="87" rx="13" ry="3.5" />
          <g className="mic-body">
            <rect className="mic-handle o" x="45" y="57" width="10" height="28" rx="4" />
            <rect className="f-c o" x="33" y="14" width="34" height="47" rx="17" />
            <path className="mic-grille" d="M40 30 H60 M39 38 H61 M40 46 H60" />
            <path className="gloss" d="M39 24 A12 12 0 0 1 48 18.5" />
          </g>
        </svg>
        <span className="gesture-badge">segure</span>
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

/** Tacada!: puxar o taco para trás (esquerda) ≥ 60 px e soltar. Armado, o taco fica amarelo
 *  e aparece "Solte!"; soltando, ele bate e a bola voa. */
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
  const ready = back >= GOLF_PX;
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
        <svg className="toy" viewBox="0 0 100 100" aria-hidden="true">
          <path className="turf" d="M6 93 H94" />
          <circle className={`golf-ball o ${swing ? 'fly' : ''}`} cx="81" cy="82" r="8.5" />
          <g
            className={`club ${swing ? 'swing' : ''} ${ready ? 'ready' : ''}`}
            style={{ transform: swing ? undefined : `rotate(${back * 0.9}deg)` }}
          >
            <path className="club-shaft-o" d="M50 6 L45 70" />
            <path className="club-shaft" d="M50 6 L45 70" />
            <path className="club-grip" d="M50 7 L48.6 25" />
            <path className="f-c o" d="M30 68 H58 Q67 68 67 77.5 Q67 87 58 87 H35 Q27 87 27 77.5 Q27 68 30 68 Z" />
            <path className="gloss" d="M33 74 H55" />
          </g>
          <path className={`golf-arrow ${back > 0 ? 'off' : ''}`} d="M28 40 H8 M17 31 L7 40 L17 49" />
        </svg>
        {ready && !swing && <span className="gesture-badge golf-release">Solte!</span>}
        <GestureHint action="golf" show={demo} />
      </div>
      <span className="label" aria-hidden="true">
        {ACTIONS.golf.word}
      </span>
      <GestureDesc action="golf" />
    </div>
  );
}

const FLICK_PX = 40;
const FLICK_MS = 250;

/** Peteleco!: deslize rápido para cima (≥ 40 px em até 250 ms). Arrastar devagar não conta.
 *  No acerto, a bola sai disparada deixando um rastro, e outra cai no lugar. */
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
        {shot > 0 && <span className="flick-trail" key={`t${shot}`} />}
        <svg className="toy" viewBox="0 0 100 100" aria-hidden="true">
          <g className="flick-arrow">
            <path d="M50 42 V12 M39 23 L50 11 L61 23" />
            <path className="faint" d="M34 30 V43 M66 30 V43" />
          </g>
          <ellipse className="drop" cx="50" cy="92" rx="30" ry="4" />
          <rect className="f-shade o" x="20" y="78" width="60" height="11" rx="5.5" />
          <g className="flick-ball" key={shot}>
            <circle className="f-c o" cx="50" cy="62" r="16" />
            <path className="gloss" d="M40 58 A11 11 0 0 1 48 50" />
            <circle className="spark" cx="43" cy="55" r="3" />
          </g>
        </svg>
        <GestureHint action="flick" show={demo} />
      </div>
      <span className="label" aria-hidden="true">
        {ACTIONS.flick.word}
      </span>
      <GestureDesc action="flick" />
    </div>
  );
}
