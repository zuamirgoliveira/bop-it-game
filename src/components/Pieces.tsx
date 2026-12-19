import { useRef, useState, PointerEvent, CSSProperties } from 'react';
import { ACTIONS } from '../engine/actions';
import { GestureDesc, pieceA11y } from './a11y';
import { GestureHint } from './GestureHint';

/*
 * As peças são brinquedos de plástico macio desenhados em SVG (proposta, 8.1): contorno
 * escuro (--outline), duas tonalidades tiradas da cor da peça (--c em cima, --c-deep na base
 * que afunda), um reflexo e um ponto de brilho. Os desenhos usam viewBox 0 0 100 100 e o
 * tamanho vem do CSS; as classes dos traços (o, f-c, f-deep, gloss, spark…) ficam em
 * styles.css, na seção "peças em SVG". A lógica dos gestos não depende do desenho.
 */

/** Bate!: dispara no pointerdown, sem esperar soltar. O botão afunda na base e, no acerto,
 *  solta uma onda de luz (a classe hit-* do encaixe, no GameScreen). */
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
      <span className="bop-toy">
        <svg className="toy" viewBox="0 0 100 100" aria-hidden="true">
          <ellipse className="drop" cx="50" cy="95" rx="40" ry="4.5" />
          <circle className="f-shade o" cx="50" cy="55" r="41" />
          <g className="bop-cap">
            <circle className="f-c o" cx="50" cy="45" r="37" />
            <path className="gloss" d="M22 42 A29 29 0 0 1 60 14" />
            <circle className="spark" cx="31.5" cy="25.5" r="5" />
          </g>
        </svg>
        <span className="bop-wave" aria-hidden="true" />
        <GestureHint action="bop" show={demo} />
      </span>
      <span className="label" aria-hidden="true">
        {ACTIONS.bop.word}
      </span>
      <GestureDesc action="bop" />
    </button>
  );
}

const TWIST_DEG = 40;

/**
 * Gira!: arraste em arco; dispara ao acumular ≥ 40° em qualquer sentido. Parado, duas setas
 * em volta do disco mostram o gesto; girando, o arco enche no sentido do giro até os 40°:
 * quem gira pouco vê que falta. O aro serrilhado gira junto com o dedo.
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
        <svg className="toy" viewBox="0 0 100 100" aria-hidden="true">
          <circle className="ring-track" cx="50" cy="50" r="46" />
          {turn !== 0 && (
            // o arco começa no alto e enche no sentido do giro (espelhado no anti-horário)
            <circle
              className="ring-fill"
              cx="50"
              cy="50"
              r="46"
              pathLength={1}
              strokeDasharray={`${Math.abs(turn)} 1`}
              transform={turn < 0 ? 'rotate(-90 50 50) translate(0 100) scale(1 -1)' : 'rotate(-90 50 50)'}
            />
          )}
          <g className={`twist-arrows ${turn !== 0 ? 'off' : ''}`}>
            <path d="M65 8.7 A44 44 0 0 1 89.9 31.4 M91 23.2 L89.9 31.4 L82.8 27" />
            <path d="M35 91.3 A44 44 0 0 1 10.1 68.6 M9 76.8 L10.1 68.6 L17.2 73" />
          </g>
          <circle className="f-deep o" cx="50" cy="54" r="32" />
          <g className="knob" transform={`rotate(${angle} 50 50)`}>
            <circle className="f-shade o" cx="50" cy="50" r="32" />
            <circle className="knurl" cx="50" cy="50" r="28.5" pathLength={100} />
            <circle className="f-c o" cx="50" cy="50" r="22" />
            <path className="grip" d="M50 50 V33" />
          </g>
          <path className="gloss" d="M34 45 A17 17 0 0 1 43 34.5" />
        </svg>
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
 * Puxa!: arraste para baixo ≥ 55 px; a bola volta com mola ao soltar. A linha tracejada marca
 * onde a bola dispara; o trilho acende atrás dela enquanto desce, e fica aceso de vez quando
 * ela passa da linha. As setas ▼ embaixo da bola dizem para onde puxar.
 */
export function PullLever({ onPull, active, demo }: { onPull: () => void; active: boolean; demo?: boolean }) {
  const st = useRef({ y0: 0, fired: false });
  const [dy, setDy] = useState(0);

  return (
    <div
      className={`piece pull ${active ? 'active' : ''} ${dy === 0 ? 'spring' : ''}`}
      style={{ ['--dy' as string]: `${dy}px` } as CSSProperties}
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
      <div className={`track ${dy >= PULL_PX ? 'ready' : ''}`}>
        <span className="pull-lit" />
        <span className="pull-goal" />
        <svg className="pull-chevrons" viewBox="0 0 20 26" aria-hidden="true">
          <path d="M3 3 L10 10 L17 3" />
          <path d="M3 15 L10 22 L17 15" />
        </svg>
        <div className="handle">
          <svg className="toy" viewBox="0 0 100 100" aria-hidden="true">
            <circle className="f-c o" cx="50" cy="50" r="45" />
            <path className="gloss" d="M20 46 A31 31 0 0 1 47 17" />
            <circle className="spark" cx="31" cy="30" r="7" />
          </svg>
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
