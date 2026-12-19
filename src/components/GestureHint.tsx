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
  return (
    <span className={`gesture-hand hand-${kind}`} aria-hidden="true">
      <span className="hand">👆</span>
    </span>
  );
}
