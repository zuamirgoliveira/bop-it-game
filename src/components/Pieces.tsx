import { useRef, useState, PointerEvent, CSSProperties } from 'react';
import { ACTIONS } from '../engine/actions';
import { GestureDesc, pieceA11y } from './a11y';
import { GestureHint } from './GestureHint';

/** Bate!: dispara no pointerdown, sem esperar soltar. */
export function BopButton({ onBop, active, demo }: { onBop: () => void; active: boolean; demo?: boolean }) {
  const [down, setDown] = useState(false);
  return (
    <button
      className={`piece bop ${down ? 'down' : ''} ${active ? 'active' : ''}`}
      onPointerDown={(e) => {
        e.preventDefault();
        setDown(true);
        onBop();
      }}
      onPointerUp={() => setDown(false)}
      onPointerLeave={() => setDown(false)}
      onPointerCancel={() => setDown(false)}
      {...pieceA11y('bop', onBop)}
    >
      <span className="label" aria-hidden="true">
        {ACTIONS.bop.word}
      </span>
      <GestureHint action="bop" show={demo} />
      <GestureDesc action="bop" />
    </button>
  );
}

const TWIST_DEG = 40;

/**
 * Gira!: arraste em arco; dispara ao acumular ≥ 40° em qualquer sentido. O anel em volta
 * do disco enche no sentido do giro até os 40°: quem gira pouco vê que falta.
 */
export function TwistKnob({ onTwist, active, demo }: { onTwist: () => void; active: boolean; demo?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const st = useRef({ last: 0, acc: 0, fired: false, base: 0 });
  const [angle, setAngle] = useState(0);
  /** Progresso até os 40° (−1 a 1; o sinal é o sentido do giro). */
  const [turn, setTurn] = useState(0);
  const reset = () => {
    setAngle(0);
    setTurn(0);
  };

  // ângulo em volta do centro do disco (não da peça inteira, que inclui o rótulo embaixo)
  const angleOf = (e: PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI;
  };

  return (
    <div
      className={`piece twist ${active ? 'active' : ''}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        st.current = { last: angleOf(e), acc: 0, fired: false, base: angle };
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const a = angleOf(e);
        let d = a - st.current.last;
        if (d > 180) d -= 360;
        if (d < -180) d += 360;
        st.current.last = a;
        st.current.acc += d;
        setAngle(st.current.base + st.current.acc);
        setTurn(Math.max(-1, Math.min(1, st.current.acc / TWIST_DEG)));
        if (!st.current.fired && Math.abs(st.current.acc) >= TWIST_DEG) {
          st.current.fired = true;
          onTwist();
        }
      }}
      onPointerUp={reset}
      onPointerCancel={reset}
      {...pieceA11y('twist', onTwist)}
    >
      <div className="knob-wrap" ref={ref}>
        <div className="knob" style={{ transform: `rotate(${angle}deg)` }}>
          <div className="knob-grip" />
        </div>
        <svg className={`twist-ring ${turn < 0 ? 'ccw' : ''}`} viewBox="0 0 100 100" aria-hidden="true">
          <circle className="ring-track" cx="50" cy="50" r="47" />
          {turn !== 0 && (
            <circle className="ring-fill" cx="50" cy="50" r="47" pathLength={1} strokeDasharray={`${Math.abs(turn)} 1`} />
          )}
        </svg>
        <span className="gesture-badge" aria-hidden="true">
          ↻
        </span>
        <GestureHint action="twist" show={demo} />
      </div>
      <span className="label" aria-hidden="true">
        {ACTIONS.twist.word}
      </span>
      <GestureDesc action="twist" />
    </div>
  );
}

const PULL_PX = 55;

/**
 * Puxa!: arraste para baixo ≥ 55 px; a alavanca volta com mola ao soltar. O trilho acende
 * atrás da bola enquanto ela desce, e fica aceso por inteiro quando chega nos 55 px.
 */
export function PullLever({ onPull, active, demo }: { onPull: () => void; active: boolean; demo?: boolean }) {
  const st = useRef({ y0: 0, fired: false });
  const [dy, setDy] = useState(0);

  return (
    <div
      className={`piece pull ${active ? 'active' : ''} ${dy === 0 ? 'spring' : ''}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        st.current = { y0: e.clientY, fired: false };
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const d = Math.max(0, Math.min(120, e.clientY - st.current.y0));
        setDy(d);
        if (!st.current.fired && d >= PULL_PX) {
          st.current.fired = true;
          onPull();
        }
      }}
      onPointerUp={() => setDy(0)}
      onPointerCancel={() => setDy(0)}
      {...pieceA11y('pull', onPull)}
    >
      <div className="track">
        <span className="pull-arrow" aria-hidden="true">
          ▼
        </span>
        <div
          className={`handle ${dy >= PULL_PX ? 'ready' : ''}`}
          style={{ transform: `translateY(${dy}px)`, ['--dy' as string]: `${dy}px` } as CSSProperties}
        >
          <GestureHint action="pull" show={demo} />
        </div>
      </div>
      <span className="label" aria-hidden="true">
        {ACTIONS.pull.word}
      </span>
      <GestureDesc action="pull" />
    </div>
  );
}
