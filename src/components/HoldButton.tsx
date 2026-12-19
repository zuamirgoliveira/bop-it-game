import { CSSProperties, ReactNode, useEffect, useRef, useState } from 'react';

/**
 * Descarta o clique que o navegador gera ao soltar o dedo. A ação já aconteceu com o dedo
 * parado, e a tela mudou: sem isto, o clique cairia no que apareceu embaixo dele.
 */
function swallowReleaseClick() {
  const stop = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
  };
  const released = () => {
    window.removeEventListener('pointerup', released, true);
    window.removeEventListener('pointercancel', released, true);
    setTimeout(() => window.removeEventListener('click', stop, true), 400);
  };
  window.addEventListener('click', stop, true);
  window.addEventListener('pointerup', released, true);
  window.addEventListener('pointercancel', released, true);
}

/**
 * Botão que só age depois de segurado por `ms`. Protege o que é de adulto (ou técnico)
 * de um toque acidental da criança, sem pedir conta nem senha. A barra enche enquanto
 * se segura (com `ring`, também um anel ao lado do "segure"); soltar antes cancela. No
 * teclado, segurar Enter ou Espaço.
 */
export function HoldButton({
  ms = 2000,
  ring = false,
  onDone,
  className = '',
  children,
}: {
  ms?: number;
  ring?: boolean;
  onDone: () => void;
  className?: string;
  children: ReactNode;
}) {
  const [progress, setProgress] = useState(0);
  const raf = useRef<number | null>(null);

  const cancel = () => {
    if (raf.current === null) return;
    cancelAnimationFrame(raf.current);
    raf.current = null;
    setProgress(0);
  };
  useEffect(() => cancel, []);

  const begin = (byPointer: boolean) => {
    if (raf.current !== null) return;
    const start = performance.now();
    const tick = () => {
      const p = Math.min(1, (performance.now() - start) / ms);
      setProgress(p);
      if (p < 1) {
        raf.current = requestAnimationFrame(tick);
        return;
      }
      raf.current = null;
      setProgress(0);
      if (byPointer) swallowReleaseClick();
      onDone();
    };
    raf.current = requestAnimationFrame(tick);
  };

  const seconds = Math.round(ms / 1000);
  return (
    <button
      className={`hold ${className}`}
      style={{ '--hold': progress } as CSSProperties}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        begin(true);
      }}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        if (!e.repeat) begin(false);
      }}
      onKeyUp={(e) => {
        if (e.key === 'Enter' || e.key === ' ') cancel();
      }}
      // segurar no Android abre o menu de contexto; aqui segurar é o gesto
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
      <span className="hold-hint">
        {ring && (
          <svg className="hold-progress" viewBox="0 0 36 36" aria-hidden="true">
            <circle className="hold-progress-track" cx="18" cy="18" r="14" pathLength={1} />
            <circle className="hold-progress-fill" cx="18" cy="18" r="14" pathLength={1} />
          </svg>
        )}
        segure {seconds} s
      </span>
    </button>
  );
}
