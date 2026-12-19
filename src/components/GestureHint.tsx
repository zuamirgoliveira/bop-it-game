import { useContext } from 'react';
import type { Action } from '../engine/actions';
import { OneTap } from './a11y';

/** O movimento que o dedo repete, por peça. */
type Kind = 'tap' | 'tap2' | 'tap3' | 'hold' | 'circle' | 'down' | 'left' | 'up' | 'scrub';
const KIND: Partial<Record<Action, Kind>> = {
  bop: 'tap',
  selfie: 'tap',
  hammer: 'tap2',
  pop: 'tap3',
  sing: 'hold',
  twist: 'circle',
  pull: 'down',
  golf: 'left',
  flick: 'up',
  scrub: 'scrub',
};

/**
 * Mão animada que faz o gesto da peça em loop, por cima dela. Aparece quando a peça é
 * pedida e quem joga ainda não a sabe (até tentar), e no Aprender. É decorativa: o gesto
 * já está descrito para o leitor de tela (`GestureDesc`). No modo um toque, e no cartão
 * de sensor que virou botão (`tap`), a mão só toca. Cada peça a põe no elemento certo:
 * a ponta do dedo fica no centro dele (o CSS de cada peça pode mudar o ponto).
 */
export function GestureHint({ action, show, tap }: { action: Action; show?: boolean; tap?: boolean }) {
  const oneTap = useContext(OneTap);
  if (!show) return null;
  const kind = oneTap || tap ? 'tap' : (KIND[action] ?? 'tap');
  // a mão é um desenho (o emoji muda de um Android para outro); a ponta do dedo fica em (13, 7)
  return (
    <span className={`gesture-hand hand-${kind}`} aria-hidden="true">
      <svg className="hand" viewBox="0 0 34 38">
        <path d="M13 7C14.7 7 16 8.3 16 10V18C16.5 17 18 16.6 19.2 17C20 16.2 21.6 16 22.7 16.8C23.5 16.2 25.2 16.3 26 17.3C26.7 18 27 19 27 20V27C27 32.5 23.3 36 18 36H16.5C13.5 36 11.5 34.7 10 32.2L5.3 24.3C4.3 22.6 5.3 20.8 7.1 21.1C8 21.3 8.8 21.9 9.4 22.7L10 23.5V10C10 8.3 11.3 7 13 7Z" />
      </svg>
    </span>
  );
}
