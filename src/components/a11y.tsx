import type { KeyboardEvent, ReactNode } from 'react';
import { ACTIONS, Action } from '../engine/actions';

/** Como fazer o gesto, em poucas palavras, para o leitor de tela. */
export const GESTURE: Record<Action, string> = {
  bop: 'toque',
  twist: 'arraste em círculo',
  pull: 'arraste para baixo',
  selfie: 'toque',
  hammer: 'toque 2 vezes',
  sing: 'toque e segure',
  golf: 'arraste para a esquerda e solte',
  pop: 'toque 3 vezes',
  scrub: 'esfregue',
  flick: 'deslize rápido para cima',
  drink: 'incline o tablet',
  cradle: 'balance o tablet',
  answer: 'gire o tablet de lado',
  saw: 'sacuda o tablet',
  shout: 'grite',
};

/**
 * Semântica de uma peça, para pôr no elemento que recebe o gesto: botão com o nome
 * do comando ("Gira!") e a descrição do gesto. No teclado (ou num acionador que
 * manda teclas), Enter e Espaço fazem o gesto inteiro de uma vez. Peça bloqueada
 * sai da ordem de foco.
 */
export function pieceA11y(action: Action, onAct: () => void, locked = false) {
  return {
    role: 'button',
    tabIndex: locked ? -1 : 0,
    'aria-label': ACTIONS[action].word,
    'aria-describedby': `gesto-${action}`,
    'aria-disabled': locked || undefined,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
      e.stopPropagation(); // senão o atalho global de teclado também dispara
      if (!locked) onAct();
    },
  };
}

/** Descrição do gesto, só para o leitor de tela (referenciada por `aria-describedby`). */
export function GestureDesc({ action }: { action: Action }) {
  return (
    <span id={`gesto-${action}`} className="sr-only">
      {GESTURE[action]}
    </span>
  );
}

/** Emoji decorativo ao lado de um texto: o leitor de tela não lê ("botão play Continuar"). */
export function Emoji({ children }: { children: ReactNode }) {
  return <span aria-hidden="true">{children}</span>;
}
