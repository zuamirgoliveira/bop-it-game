import { useEffect, useRef, useState } from 'react';
import { ACTIONS } from '../engine/actions';
import type { PieceProps } from './TouchExtras';
import { GestureDesc, pieceA11y } from './a11y';
import { GestureHint } from './GestureHint';
import { useFlip } from './flip';

const POP_TAPS = 3;
const POP_GAP_MS = 1200;
/** Quanto o balão cresce a cada toque: no 2º ele ainda cabe na caixa da peça. */
const BALLOON_GROW = 0.15;

/** Desenho do Estoura! (a peça e a miniatura): o balão parado; a peça o aumenta a cada toque. */
export const BALLOON_ART = (
  <>
    <path className="balloon-string" d="M50 85 C46 89 54 93 50 98" />
    <path className="f-shade o" d="M45 85 L55 85 L50 77 Z" />
    <ellipse className="f-c o" cx="50" cy="45" rx="27" ry="31.5" />
    <ellipse className="balloon-shine" cx="39" cy="33" rx="6" ry="11" transform="rotate(25 39 33)" />
    <circle className="spark" cx="37" cy="24" r="3" />
  </>
);

/**
 * Estoura!: 3 toques no balão, com até 1,2 s entre eles.
 * O balão cresce a cada toque (a dica "3×" conta quantos faltam) e estoura no terceiro,
 * soltando confete.
 */
export function BalloonPop({ onAct, active, demo }: PieceProps) {
  const st = useRef({ taps: 0, last: -Infinity });
  const [taps, setTaps] = useState(0);
  const [popped, setPopped] = useState(0);
  const resetTimer = useRef<number>();

  useEffect(() => () => clearTimeout(resetTimer.current), []);

  return (
    <div className={`piece pop ${active ? 'active' : ''}`}>
      <button
        className="balloon-pad"
        onPointerDown={(e) => {
          e.preventDefault();
          const s = st.current;
          if (e.timeStamp - s.last > POP_GAP_MS) s.taps = 0; // demorou: começa de novo
          s.last = e.timeStamp;
          s.taps++;
          clearTimeout(resetTimer.current);
          if (s.taps >= POP_TAPS) {
            s.taps = 0;
            setTaps(0);
            setPopped((n) => n + 1);
            onAct();
            return;
          }
          setTaps(s.taps);
          // murcha de volta se parar de tocar
          resetTimer.current = window.setTimeout(() => {
            s.taps = 0;
            setTaps(0);
          }, POP_GAP_MS);
        }}
        {...pieceA11y('pop', onAct)}
      >
        {popped > 0 && (
          <span className="confetti" key={popped}>
            {Array.from({ length: 10 }, (_, i) => (
              <i key={i} style={{ ['--a' as string]: `${i * 36}deg` }} />
            ))}
          </span>
        )}
        <svg
          className="toy balloon"
          key={`b${popped}`}
          viewBox="0 0 100 100"
          aria-hidden="true"
          style={{ transform: `scale(${1 + taps * BALLOON_GROW})` }}
        >
          {BALLOON_ART}
        </svg>
        <span className="gesture-badge">{taps > 0 ? `${POP_TAPS - taps}!` : '3×'}</span>
        <GestureHint action="pop" show={demo} />
      </button>
      <span className="label" aria-hidden="true">
        {ACTIONS.pop.word}
      </span>
      <GestureDesc action="pop" />
    </div>
  );
}

const SCRUB_COLS = 8;
const SCRUB_ROWS = 6;
const SCRUB_DONE = 0.6;
const BRUSH_PX = 22;

/** Miniatura do Limpa!: a peça de verdade junta um desenho, a sujeira num canvas e a moldura
 *  por cima; aqui, a janela suja com a esponja, parada, num SVG só (as medidas da moldura e
 *  da esponja são as da peça, dentro da borda). */
export const SCRUB_MINI = (
  <>
    <rect className="mini-dirt" x="3" y="3" width="94" height="94" rx="10" />
    <circle className="mini-dirt-dark" cx="30" cy="28" r="10" />
    <circle className="mini-dirt-light" cx="70" cy="30" r="8" />
    <circle className="mini-dirt-light" cx="28" cy="72" r="8" />
    <circle className="mini-dirt-dark" cx="66" cy="68" r="9" />
    <path className="frame-bars" d="M50 10 V90 M10 50 H90" />
    <rect className="frame-wood" x="7" y="7" width="86" height="86" rx="7" />
    <rect className="frame-line" x="11" y="11" width="78" height="78" rx="4" />
    <rect className="o" fill="none" x="3" y="3" width="94" height="94" rx="10" />
    <g className="mini-sponge" transform="rotate(-12 70 71.4) translate(52 58.8) scale(0.9)">
      <rect className="o" x="3" y="3" width="34" height="22" rx="6" />
      <circle cx="12" cy="11" r="2" />
      <circle cx="24" cy="17" r="2" />
      <circle cx="29" cy="9" r="1.8" />
    </g>
  </>
);

/** O que aparece atrás da sujeira, um por rodada (desenhos, não emoji: o emoji muda de um
 *  Android para outro). */
const PICTURES = [
  <g key="sol" className="pic-sun">
    <path className="pic-rays" d="M50 22 V30 M50 70 V78 M22 50 H30 M70 50 H78 M30 30 L36 36 M64 64 L70 70 M30 70 L36 64 M64 36 L70 30" />
    <circle className="o" cx="50" cy="50" r="15" />
  </g>,
  <g key="arco-iris" className="pic-rainbow">
    <path className="o r1" d="M20 68 A30 30 0 0 1 80 68 L73 68 A23 23 0 0 0 27 68 Z" />
    <path className="o r2" d="M27 68 A23 23 0 0 1 73 68 L66 68 A16 16 0 0 0 34 68 Z" />
    <path className="o r3" d="M34 68 A16 16 0 0 1 66 68 L59 68 A9 9 0 0 0 41 68 Z" />
  </g>,
  <path
    key="estrela"
    className="pic-star o"
    d="M50 24 L57.6 40.5 L75.7 42.6 L62.3 55 L65.9 72.9 L50 64 L34.1 72.9 L37.7 55 L24.3 42.6 L42.4 40.5 Z"
  />,
  <g key="flor" className="pic-flower">
    <path className="pic-stem" d="M50 58 V80" />
    <circle className="o" cx="50" cy="35" r="9" />
    <circle className="o" cx="62.4" cy="44" r="9" />
    <circle className="o" cx="57.6" cy="58.6" r="9" />
    <circle className="o" cx="42.4" cy="58.6" r="9" />
    <circle className="o" cx="37.6" cy="44" r="9" />
    <circle className="o pic-center" cx="50" cy="48" r="7.5" />
  </g>,
  <path
    key="coracao"
    className="pic-heart o"
    d="M50 74 C34 62 24 53 24 41 C24 33 30 27 37.5 27 C43 27 47.5 30 50 35 C52.5 30 57 27 62.5 27 C70 27 76 33 76 41 C76 53 66 62 50 74 Z"
  />,
  <g key="peixe" className="pic-fish">
    <path className="o" d="M64 50 L79 39 L79 61 Z" />
    <ellipse className="o" cx="46" cy="50" rx="21" ry="13" />
    <circle className="pic-eye" cx="36" cy="47" r="2.8" />
  </g>,
];

/**
 * Limpa!: esfregar a janela suja. A sujeira some onde o dedo passa (canvas)
 * e conta quando 60% da janela estiver limpa; depois suja de novo. Enquanto ela está
 * suja, uma esponja mostra o gesto (balança quando a peça é pedida).
 */
export function ScrubWindow({ onAct, active, demo }: PieceProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cleaned = useRef(new Set<number>());
  const last = useRef<{ x: number; y: number } | null>(null);
  /** Travada entre o acerto e a sujeira nova: evita contar a mesma janela várias vezes. */
  const locked = useRef(false);
  const [pct, setPct] = useState(0);
  const [round, setRound] = useState(0);
  const [shine, setShine] = useState(false);
  // na metade girada do Cooperativo, o canto de cima à esquerda da janela fica embaixo à direita na tela
  const flipped = useFlip() < 0;

  // pinta a sujeira (a cada rodada)
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = c.clientWidth * dpr;
    c.height = c.clientHeight * dpr;
    const ctx = c.getContext('2d')!;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#7a6a55';
    ctx.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(60,45,30,0.55)' : 'rgba(150,130,100,0.5)';
      ctx.beginPath();
      ctx.arc(Math.random() * c.width, Math.random() * c.height, (6 + Math.random() * 14) * dpr, 0, Math.PI * 2);
      ctx.fill();
    }
    cleaned.current.clear();
    setPct(0);
    locked.current = false;
  }, [round]);

  const scrub = (clientX: number, clientY: number) => {
    if (locked.current) return;
    const c = canvas.current!;
    const r = c.getBoundingClientRect();
    const x = flipped ? r.right - clientX : clientX - r.left;
    const y = flipped ? r.bottom - clientY : clientY - r.top;
    const dpr = c.width / r.width;
    const ctx = c.getContext('2d')!;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'round';
    ctx.lineWidth = BRUSH_PX * 2 * dpr;
    ctx.beginPath();
    const from = last.current ?? { x, y };
    ctx.moveTo(from.x * dpr, from.y * dpr);
    ctx.lineTo(x * dpr + 0.01, y * dpr);
    ctx.stroke();
    last.current = { x, y };

    // marca as células da grade cobertas pelo pincel (sem ler pixels)
    const cw = r.width / SCRUB_COLS;
    const ch = r.height / SCRUB_ROWS;
    for (let row = 0; row < SCRUB_ROWS; row++)
      for (let col = 0; col < SCRUB_COLS; col++) {
        const cx = (col + 0.5) * cw;
        const cy = (row + 0.5) * ch;
        if (distToSegment(cx, cy, from.x, from.y, x, y) <= BRUSH_PX) cleaned.current.add(row * SCRUB_COLS + col);
      }
    const p = cleaned.current.size / (SCRUB_COLS * SCRUB_ROWS);
    setPct(p);
    if (p >= SCRUB_DONE) {
      locked.current = true;
      last.current = null;
      cleaned.current.clear();
      setShine(true);
      onAct();
      setTimeout(() => {
        setShine(false);
        setRound((n) => n + 1);
      }, 600);
    }
  };

  return (
    <div className={`piece scrub ${active ? 'active' : ''}`}>
      <div
        className={`window ${shine ? 'shine' : ''} ${active || demo ? 'wiggle' : ''}`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          last.current = null;
          scrub(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) scrub(e.clientX, e.clientY);
        }}
        onPointerUp={() => (last.current = null)}
        {...pieceA11y('scrub', onAct)}
      >
        <svg className="window-picture" viewBox="0 0 100 100" aria-hidden="true">
          {PICTURES[round % PICTURES.length]}
        </svg>
        <canvas ref={canvas} className="dirt" />
        {/* a moldura fica por cima da sujeira: a sujeira só aparece no vidro */}
        <svg className="window-frame" viewBox="0 0 100 100" aria-hidden="true">
          <path className="frame-bars" d="M50 8 V92 M8 50 H92" />
          <rect className="frame-wood" x="4.5" y="4.5" width="91" height="91" rx="8" />
          <rect className="frame-line" x="9" y="9" width="82" height="82" rx="4" />
        </svg>
        {pct === 0 && !shine && (
          <svg className="sponge" viewBox="0 0 40 28" aria-hidden="true">
            <rect className="o" x="3" y="3" width="34" height="22" rx="6" />
            <circle cx="12" cy="11" r="2" />
            <circle cx="24" cy="17" r="2" />
            <circle cx="29" cy="9" r="1.8" />
          </svg>
        )}
        <span className="scrub-bar">
          <span style={{ width: `${Math.min(1, pct / SCRUB_DONE) * 100}%` }} />
        </span>
        <GestureHint action="scrub" show={demo} />
      </div>
      <span className="label" aria-hidden="true">
        {ACTIONS.scrub.word}
      </span>
      <GestureDesc action="scrub" />
    </div>
  );
}

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
