import { useEffect, useRef, useState } from 'react';
import { ACTIONS } from '../engine/actions';
import type { Action } from '../engine/actions';

/**
 * Cartão de ação por movimento: mostra a instrução e a barra de progresso do gesto.
 * Sem sensor (ex.: computador), o cartão vira um botão de toque.
 */
export function MotionCard({
  action,
  onAct,
  active,
  progress,
  sensor,
}: PieceProps & { action: Action; progress: number; sensor: boolean }) {
  const def = ACTIONS[action];
  return (
    <div className={`piece motion motion-${action} ${active ? 'active' : ''}`}>
      <button
        className="motion-card"
        onPointerDown={(e) => {
          if (sensor) return;
          e.preventDefault();
          onAct();
        }}
        aria-label={def.word}
      >
        <span className={`motion-icon ${active ? 'demo' : ''}`}>{def.icon}</span>
        <span className="motion-hint">{sensor ? def.hint : 'Toque!'}</span>
        <span className="motion-bar">
          <span style={{ width: `${active ? progress * 100 : 0}%` }} />
        </span>
      </button>
      <span className="label">{def.word.replace('!', '').toUpperCase()}</span>
    </div>
  );
}

const COMB_PX = 30;
const COMB_STROKES = 3;

const COMB_RESET_MS = 1500;

/**
 * Penteia!: 3 passadas do pente para baixo (≥ 30 px cada). Pode ser num arraste
 * contínuo (sobe e desce) ou em toques separados; passadas zeram após 1,5 s parado.
 */
export function CombPad({ onAct, active }: PieceProps) {
  const st = useRef({ top: 0, strokes: 0, last: 0 });
  const [strokes, setStrokes] = useState(0);
  return (
    <div
      className={`piece comb ${active ? 'active' : ''}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        const s = st.current;
        if (e.timeStamp - s.last > COMB_RESET_MS) {
          s.strokes = 0;
          setStrokes(0);
        }
        s.top = e.clientY;
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const s = st.current;
        const y = e.clientY;
        if (y < s.top) s.top = y; // subiu: novo ponto de partida da passada
        if (y - s.top < COMB_PX) return;
        s.top = y; // precisa subir de novo para contar outra
        s.last = e.timeStamp;
        s.strokes++;
        if (s.strokes >= COMB_STROKES) {
          s.strokes = 0;
          onAct();
        }
        setStrokes(s.strokes);
      }}
      aria-label="Penteia"
    >
      <div className="hair">
        <span className="comb-icon" style={{ transform: `translateY(${strokes * 8}px)` }}>
          🪮
        </span>
        <span className="comb-count">{'•'.repeat(strokes)}</span>
      </div>
      <span className="label">PENTEIA</span>
    </div>
  );
}

interface PieceProps {
  onAct: () => void;
  active: boolean;
}

/** Selfie!: toque no disparador; a lente pisca (só a peça, sem flash de tela inteira). */
export function SelfieCamera({ onAct, active }: PieceProps) {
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
        aria-label="Selfie"
      >
        <span className="lens" key={flash} />
      </button>
      <span className="label">SELFIE</span>
    </div>
  );
}

const HAMMER_GAP_MS = 800;

/** Martela!: 2 toques no prego com até 800 ms entre eles. Um toque só não conta. */
export function HammerNail({ onAct, active }: PieceProps) {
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
        aria-label="Martela"
      >
        <span className="nail" style={{ transform: `translateY(${depth * 12}px)` }} />
        <span className="wood" />
        {depth > 0 && (
          <span className="hammer-hit" key={depth}>
            🔨
          </span>
        )}
        <span className="hammer-hint">{depth === 1 ? '+1!' : '2×'}</span>
      </button>
      <span className="label">MARTELA</span>
    </div>
  );
}

const SING_HOLD_MS = 350;

/** Canta!: segurar o microfone até a barra encher (350 ms). */
export function SingMic({ onAct, active }: PieceProps) {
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
        aria-label="Canta"
      >
        🎤
        <span className="hold-bar" />
      </button>
      <span className="label">CANTA</span>
    </div>
  );
}

const GOLF_PX = 60;

/** Tacada!: puxar o taco para trás (esquerda) ≥ 60 px e soltar. */
export function GolfClub({ onAct, active }: PieceProps) {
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
      aria-label="Tacada"
    >
      <div className="green">
        <div
          className={`club ${swing ? 'swing' : ''} ${back >= GOLF_PX ? 'ready' : ''}`}
          style={{ transform: swing ? undefined : `rotate(${back * 0.9}deg)` }}
        />
        <div className={`ball ${swing ? 'fly' : ''}`} />
      </div>
      <span className="label">TACADA</span>
    </div>
  );
}

const WHIP_MIN_SEG = 25;
const WHIP_REVERSALS = 3;
const WHIP_WINDOW_MS = 800;

/** Chicoteia!: zigue-zague rápido — 3 trocas de direção (segmentos ≥ 25 px) em até 800 ms. */
export function WhipPad({ onAct, active }: PieceProps) {
  const st = useRef({ extreme: 0, dir: 0, reversals: [] as number[], fired: false });
  const [crack, setCrack] = useState(0);
  return (
    <div
      className={`piece whip ${active ? 'active' : ''}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        st.current = { extreme: e.clientX, dir: 0, reversals: [], fired: false };
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const s = st.current;
        const x = e.clientX;
        const d = x - s.extreme;
        if (s.dir === 0) {
          // define o primeiro sentido após andar o mínimo
          if (Math.abs(d) >= WHIP_MIN_SEG) {
            s.dir = Math.sign(d);
            s.extreme = x;
          }
          return;
        }
        if (Math.sign(d) === s.dir) {
          s.extreme = x; // segue no mesmo sentido: estende o ponto extremo
          return;
        }
        if (Math.abs(d) < WHIP_MIN_SEG) return; // micro-volta: ignora
        // voltou ≥ 25 px a partir do extremo → troca de direção
        s.reversals = [...s.reversals, e.timeStamp].filter((t) => e.timeStamp - t <= WHIP_WINDOW_MS);
        s.dir = -s.dir;
        s.extreme = x;
        if (!s.fired && s.reversals.length >= WHIP_REVERSALS) {
          s.fired = true;
          setCrack((c) => c + 1);
          onAct();
        }
      }}
      aria-label="Chicoteia"
    >
      <div className="whip-pad">
        <span className="whip-line" key={crack}>
          〰️
        </span>
      </div>
      <span className="label">CHICOTEIA</span>
    </div>
  );
}

const FLICK_PX = 40;
const FLICK_MS = 250;

/** Peteleco!: deslize rápido para cima (≥ 40 px em até 250 ms). Arrastar devagar não conta. */
export function FlickPad({ onAct, active }: PieceProps) {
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
      aria-label="Peteleco"
    >
      <div className="flick-pad">
        <span className="flick-ball" key={shot} />
        <span className="flick-arrow">⇡</span>
      </div>
      <span className="label">PETELECO</span>
    </div>
  );
}
