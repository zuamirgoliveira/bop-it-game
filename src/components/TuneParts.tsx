import { BPM_STEP } from '../engine/tuning';
import { Check } from './TempoExtra';
import { Glyph } from './Icon';

/** Controles dos diálogos de ajustes ("Como Ana joga", "Peças e gestos"). */

export interface Opt<T> {
  value: T;
  label: string;
  icon?: string;
}

/**
 * Linha de opções: rótulo em cima, botões com ✓ na escolhida e, se houver, uma explicação embaixo.
 * `locked`: outra escolha decide (o tema Calmo decide as animações e o jeito do som); os botões
 * ficam com `aria-disabled` (e não `disabled`, para o foco do teclado não sair do lugar), e a
 * explicação diz o porquê.
 */
export function Choice<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  hint,
  locked = false,
}: {
  id: string;
  label: string;
  value: T;
  options: Opt<T>[];
  onChange: (v: T) => void;
  hint?: string;
  locked?: boolean;
}) {
  return (
    <div className="tune-row">
      <span className="tune-label" id={id}>
        {label}
      </span>
      <div className="tune-opts" role="group" aria-labelledby={id}>
        {options.map((o) => (
          <button
            key={o.value}
            className={value === o.value ? 'on' : ''}
            aria-pressed={value === o.value}
            aria-disabled={locked || undefined}
            aria-describedby={locked && hint ? `${id}-hint` : undefined}
            onClick={() => !locked && onChange(o.value)}
          >
            {value === o.value && <Check />}
            {o.icon && <Glyph icon={o.icon} />} {o.label}
          </button>
        ))}
      </div>
      {hint && (
        <small className="tune-hint" id={`${id}-hint`}>
          {hint}
        </small>
      )}
    </div>
  );
}

/** Número com − e + grandes (mais fácil que um controle deslizante para quem tem tremor). */
export function Stepper({
  id,
  label,
  value,
  range: [min, max],
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  range: [number, number];
  onChange: (v: number) => void;
}) {
  const step = (d: number) => onChange(Math.min(max, Math.max(min, value + d)));
  // no limite, `aria-disabled` (e não `disabled`): o foco do teclado não cai fora do diálogo
  return (
    <div className="tune-row">
      <span className="tune-label" id={id}>
        {label}
      </span>
      <div className="stepper" role="group" aria-labelledby={id}>
        <button aria-label="Mais devagar" aria-disabled={value <= min} onClick={() => step(-BPM_STEP)}>
          −
        </button>
        <output aria-live="polite">{value}</output>
        <button aria-label="Mais rápido" aria-disabled={value >= max} onClick={() => step(BPM_STEP)}>
          +
        </button>
        <span className="stepper-unit">batidas por minuto</span>
      </div>
    </div>
  );
}
