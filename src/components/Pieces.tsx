import { useRef, useState, PointerEvent } from 'react';
import { ACTIONS } from '../engine/actions';
import { GestureDesc, pieceA11y } from './a11y';

/** Bate!: dispara no pointerdown, sem esperar soltar. */
export function BopButton({ onBop, active, locked }: { onBop: () => void; active: boolean; locked?: boolean }) {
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
      {...pieceA11y('bop', onBop, locked)}
    >
      <span className="label" aria-hidden="true">
        {ACTIONS.bop.word}
      </span>
      <GestureDesc action="bop" />
    </button>
  );
}

const TWIST_DEG = 40;

/** Gira!: arraste em arco; dispara ao acumular ≥ 40° em qualquer sentido. */
export function TwistKnob({ onTwist, active, locked }: { onTwist: () => void; active: boolean; locked?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const st = useRef({ last: 0, acc: 0, fired: false, base: 0 });
  const [angle, setAngle] = useState(0);

  const angleOf = (e: PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI;
  };

  return (
    <div
      ref={ref}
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
        if (!st.current.fired && Math.abs(st.current.acc) >= TWIST_DEG) {
          st.current.fired = true;
          onTwist();
        }
      }}
      onPointerUp={() => setAngle(0)}
      onPointerCancel={() => setAngle(0)}
      {...pieceA11y('twist', onTwist, locked)}
    >
      <div className="knob" style={{ transform: `rotate(${angle}deg)` }}>
        <div className="knob-grip" />
      </div>
      <span className="label" aria-hidden="true">
        {ACTIONS.twist.word}
      </span>
      <GestureDesc action="twist" />
    </div>
  );
}

const PULL_PX = 55;

/** Puxa!: arraste para baixo ≥ 55 px; a alavanca volta com mola ao soltar. */
export function PullLever({ onPull, active, locked }: { onPull: () => void; active: boolean; locked?: boolean }) {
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
      {...pieceA11y('pull', onPull, locked)}
    >
      <div className="track">
        <div className="handle" style={{ transform: `translateY(${dy}px)` }} />
      </div>
      <span className="label" aria-hidden="true">
        {ACTIONS.pull.word}
      </span>
      <GestureDesc action="pull" />
    </div>
  );
}
