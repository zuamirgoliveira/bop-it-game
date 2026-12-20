import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ACTIONS } from '../engine/actions';
import type { Action } from '../engine/actions';
import { GestureDesc, pieceA11y } from './a11y';
import { GestureHint } from './GestureHint';
import { useFlip } from './flip';

/** Moldura do tablet desenhado nos cartões de sensor; a tela tem a cor da peça. */
function Tablet({ x, y, w, h, children }: { x: number; y: number; w: number; h: number; children: ReactNode }) {
  const [ix, iy] = w > h ? [6, 5] : [5, 6];
  return (
    <g className="mv-tablet">
      <rect className="tab-frame o" x={x} y={y} width={w} height={h} rx="8" />
      <rect className="f-c" x={x + ix} y={y + iy} width={w - 2 * ix} height={h - 2 * iy} rx="4" />
      {children}
    </g>
  );
}

/**
 * Desenho de cada cartão de sensor: o tablet que faz o movimento (Grita!: o megafone).
 * As setas (`mv-arrow`, `mv-lines`, `mv-track`) mostram o movimento e somem quando o cartão
 * vira botão. O tablet animado não sai do quadro de 100 × 100 em nenhum ponto do movimento.
 * A miniatura da peça (PieceIcon) usa o mesmo desenho, parado.
 */
export const MOTION_ART: Partial<Record<Action, ReactNode>> = {
  drink: (
    <>
      <Tablet x={24} y={22} w={44} h={66}>
        <path className="tab-icon o-thin" d="M37 42 H55 L52 70 H40 Z" />
        <path className="juice" d="M39.2 53 H52.8 L51.4 68.8 H40.6 Z" />
        <path className="straw" d="M50 42 L54 32" />
      </Tablet>
      <g className="mv-arrow">
        <path d="M85 58 A30 30 0 0 0 74 22" />
        <path d="M82 22.5 L74 22 L76.5 29.5" />
      </g>
    </>
  ),
  cradle: (
    <>
      <g className="mv-arrow">
        <path d="M24 22 Q50 6 76 22" />
        <path d="M32 25 L24 22 L28 14.5 M68 25 L76 22 L72 14.5" />
      </g>
      <path className="cradle-arc" d="M14 80 Q50 102 86 80" />
      <Tablet x={17} y={38} w={66} h={40}>
        <path className="moon o-thin" d="M57 48 A10 10 0 1 0 61 66 A8 8 0 1 1 57 48 Z" />
        <path className="moon" d="M38 50 L40 54 L44.4 54.6 L41.2 57.6 L42 62 L38 59.9 L34 62 L34.8 57.6 L31.6 54.6 L36 54 Z" />
      </Tablet>
    </>
  ),
  answer: (
    <>
      <circle className="mv-track" cx="50" cy="52" r="42" />
      <g className="mv-arrow">
        <path d="M74.1 17.6 A42 42 0 0 1 91.8 48.3" />
        <path d="M95.7 41 L91.8 48.3 L86.8 41.8" />
      </g>
      <Tablet x={20} y={32} w={60} h={40}>
        <path
          className="tab-icon o-thin"
          d="M41 45 C41 43 43 42 45 43 L48 46 C49 47 48.5 49 47 49.5 C48 52.5 50 54.5 53 55.5 C53.5 54 55.5 53.5 56.5 54.5 L59.5 57.5 C60.5 59.5 59 61 57 61 C48 61 41 54 41 45 Z"
        />
      </Tablet>
    </>
  ),
  saw: (
    <>
      <path className="mv-lines" d="M5 40 H12 M3 50 H11 M88 40 H95 M89 50 H97" />
      <Tablet x={20} y={28} w={60} h={40}>
        <path className="tab-icon o-thin" d="M32 42 H61 L66 47 V52 H32 Z" />
        <path className="saw-teeth" d="M32 52 L35 56 L38 52 L41 56 L44 52 L47 56 L50 52 L53 56 L56 52 L59 56 L62 52 L65 56" />
      </Tablet>
      <g className="mv-arrow">
        <path d="M24 84 H76" />
        <path d="M32 77 L23 84 L32 91 M68 77 L77 84 L68 91" />
      </g>
    </>
  ),
  shout: (
    <>
      <path className="f-shade o" d="M33 58 L36 76 H44 L42 62" />
      <rect className="f-shade o" x="11" y="38" width="13" height="21" rx="3" />
      <path className="f-c o" d="M23 40 L56 24 V73 L23 57 Z" />
      <path className="gloss" d="M30 42 L49 33" />
      <path className="wave w1" d="M65 38 Q71 48.5 65 59" />
      <path className="wave w2" d="M73 30 Q83 48.5 73 67" />
      <path className="wave w3" d="M81 22 Q95 48.5 81 75" />
    </>
  ),
};

/** Grita!: quantas ondas do megafone acendem com o volume (1 = o limiar do grito). */
function shoutLevel(progress: number) {
  return progress >= 1 ? 3 : progress >= 2 / 3 ? 2 : progress >= 1 / 3 ? 1 : 0;
}

/**
 * Cartão de ação por sensor: o tablet desenhado faz o movimento (`moving`) quando a peça é
 * pedida ou mostrada, e a barra aparece assim que o gesto começa. A instrução
 * (`ACTIONS[a].hint`) aparece embaixo do comando, na partida, onde cabe em letra grande.
 * No Grita!, `progress` é o volume (1 = alto o bastante): as ondas acendem com ele, como um
 * medidor, e a plaquinha pede "mais alto!" enquanto não chega lá.
 * Sem sensor (computador, ou o ajuste "sem mexer o tablet"), o cartão vira um botão de toque:
 * as setas somem e a plaquinha diz "Toque!". `active` só acende a peça; quem chama passa
 * `progress` 0 quando o cartão não é o pedido. Sem sensor, com `demo`, a mão toca o cartão.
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
  const shout = action === 'shout';
  /** O gesto começou (no Grita!, já há som): a barra aparece. */
  const started = sensor && progress > 0;
  const cls = [
    'motion-card',
    sensor ? '' : 'tap',
    sensor && (active || demo) ? 'moving' : '',
    shout && started ? `heard lvl-${shoutLevel(progress)}` : '',
  ];
  return (
    <div className={`piece motion motion-${action} ${active ? 'active' : ''}`}>
      <button
        className={cls.filter(Boolean).join(' ')}
        onPointerDown={(e) => {
          if (sensor) return;
          e.preventDefault();
          onAct();
        }}
        {...pieceA11y(action, sensor ? () => {} : onAct)}
      >
        <svg className="toy" viewBox="0 0 100 100" aria-hidden="true">
          {MOTION_ART[action]}
        </svg>
        {started && (
          <span className="motion-bar">
            <span style={{ width: `${Math.min(1, progress) * 100}%` }} />
          </span>
        )}
        {!sensor && <span className="gesture-badge">Toque!</span>}
        {shout && started && progress < 1 && <span className="gesture-badge">mais alto!</span>}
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

/** Desenho do Selfie! (a peça e a miniatura); `flash` muda a cada toque e faz a lente piscar. */
export function SelfieArt({ flash = 0 }: { flash?: number }) {
  return (
    <>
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
    </>
  );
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
          <SelfieArt flash={flash} />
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

/** Desenho do Martela! (a peça e a miniatura): o prego afunda 7 unidades a cada toque (`depth`). */
export function HammerArt({ depth = 0 }: { depth?: number }) {
  return (
    <>
      <ellipse className="drop" cx="50" cy="94" rx="40" ry="4.5" />
      <g className="nail" style={{ transform: `translateY(${depth * 7}px)` }}>
        <rect className="f-c o" x="45" y="27" width="10" height="40" />
        <ellipse className="f-light o" cx="50" cy="27" rx="22" ry="8" />
        <ellipse className="nail-shine" cx="43" cy="25" rx="8" ry="2.4" />
      </g>
      <rect className="wood o" x="8" y="58" width="84" height="32" rx="6" />
      <path className="grain" d="M16 69 H45 M56 79 H84 M22 82 H39" />
    </>
  );
}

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
          <HammerArt depth={depth} />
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

/** Desenho do Canta! (a peça e a miniatura): o microfone e o anel que enche enquanto o dedo
 *  segura (o CSS enche o anel com a classe `holding` do botão). */
export const SING_ART = (
  <>
    <circle className="hold-track" cx="50" cy="50" r="46" pathLength={1} />
    <circle className="hold-fill" cx="50" cy="50" r="46" pathLength={1} transform="rotate(-90 50 50)" />
    <ellipse className="drop" cx="50" cy="87" rx="13" ry="3.5" />
    <g className="mic-body">
      <rect className="mic-handle o" x="45" y="57" width="10" height="28" rx="4" />
      <rect className="f-c o" x="33" y="14" width="34" height="47" rx="17" />
      <path className="mic-grille" d="M40 30 H60 M39 38 H61 M40 46 H60" />
      <path className="gloss" d="M39 24 A12 12 0 0 1 48 18.5" />
    </g>
  </>
);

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
          {SING_ART}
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

/** Desenho da Tacada! (a peça e a miniatura): `back` é quanto o taco foi puxado (px; armado a
 *  partir de 60) e `swing`, a tacada depois de soltar. Parado, a seta ← mostra o gesto. */
export function GolfArt({ back = 0, swing = false }: { back?: number; swing?: boolean }) {
  const ready = back >= GOLF_PX;
  return (
    <>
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
    </>
  );
}

/** Tacada!: puxar o taco para trás (esquerda) ≥ 60 px e soltar. Armado, o taco fica amarelo
 *  e aparece "Solte!"; soltando, ele bate e a bola voa. */
export function GolfClub({ onAct, active, demo }: PieceProps) {
  const st = useRef({ x0: 0 });
  const [back, setBack] = useState(0);
  const k = useFlip(); // na metade girada do Cooperativo, "para a esquerda" é para a direita na tela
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
        setBack(Math.max(0, Math.min(100, (st.current.x0 - e.clientX) * k)));
      }}
      onPointerUp={end}
      onPointerCancel={() => setBack(0)}
      {...pieceA11y('golf', onAct)}
    >
      <div className="green">
        <svg className="toy" viewBox="0 0 100 100" aria-hidden="true">
          <GolfArt back={back} swing={swing} />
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

/** Desenho do Peteleco! (a peça e a miniatura): a seta para cima, a base e a bola; `shot`
 *  muda a cada acerto e faz uma bola nova cair no lugar. */
export function FlickArt({ shot = 0 }: { shot?: number }) {
  return (
    <>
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
    </>
  );
}

/** Peteleco!: deslize rápido para cima (≥ 40 px em até 250 ms). Arrastar devagar não conta.
 *  No acerto, a bola sai disparada deixando um rastro, e outra cai no lugar. */
export function FlickPad({ onAct, active, demo }: PieceProps) {
  const st = useRef({ y0: 0, t0: 0, fired: false });
  const [shot, setShot] = useState(0);
  const k = useFlip(); // na metade girada do Cooperativo, "para cima" é para baixo na tela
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
        if ((s.y0 - e.clientY) * k >= FLICK_PX) {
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
          <FlickArt shot={shot} />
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
