import { CSSProperties, KeyboardEvent, ReactNode, useEffect, useRef } from 'react';

const FOCUSABLE = 'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])';

/**
 * Diálogo por cima da tela: `role="dialog"`, foco no botão principal (marcado com
 * `data-autofocus`) ou no próprio diálogo, Tab preso dentro dele e o foco devolvido
 * ao fechar. O Voltar do Android é tratado por quem abre (ver back.ts).
 */
export function Dialog({
  className = '',
  overlayClass = '',
  label,
  labelledBy,
  describedBy,
  onBackdrop,
  style,
  children,
}: {
  className?: string;
  overlayClass?: string;
  /** Nome do diálogo, quando não há um título visível (senão, use `labelledBy`). */
  label?: string;
  labelledBy?: string;
  /** Texto lido depois do nome, ao abrir (ex.: a pontuação no fim de jogo). */
  describedBy?: string;
  /** Toque fora do cartão (ex.: fechar as configurações). */
  onBackdrop?: () => void;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current!;
    const before = document.activeElement as HTMLElement | null;
    (el.querySelector<HTMLElement>('[data-autofocus]:not(:disabled)') ?? el).focus({ preventScroll: true });
    return () => {
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, []);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const items = [...ref.current!.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div className={`overlay ${overlayClass}`} onClick={onBackdrop}>
      <div
        ref={ref}
        className={`card ${className}`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
        style={style}
        onKeyDown={onKeyDown}
        onClick={onBackdrop ? (e) => e.stopPropagation() : undefined}
      >
        {children}
      </div>
    </div>
  );
}
