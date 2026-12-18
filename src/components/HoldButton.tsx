import { CSSProperties, ReactNode, useEffect, useRef, useState } from 'react';

/**
 * Botão que só age depois de segurado por `ms`. Protege o que é de adulto (ou técnico)
 * de um toque acidental da criança, sem pedir conta nem senha. A barra enche enquanto
 * se segura; soltar antes cancela. No teclado, segurar Enter ou Espaço.
 */
export function HoldButton({
  ms = 2000,
  onDone,
  className = '',
  children,
}: {
  ms?: number;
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

  const begin = () => {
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
        begin();
      }}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        if (!e.repeat) begin();
      }}
      onKeyUp={(e) => {
        if (e.key === 'Enter' || e.key === ' ') cancel();
      }}
      // segurar no Android abre o menu de contexto; aqui segurar é o gesto
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
      <span className="hold-hint">segure {seconds} s</span>
    </button>
  );
}
