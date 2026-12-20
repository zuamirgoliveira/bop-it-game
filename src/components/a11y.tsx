import { createContext, useContext, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { ACTIONS, Action } from '../engine/actions';

/** Modo um toque (ajuste do perfil): toda peça funciona com um toque, e a descrição do gesto diz isso. */
export const OneTap = createContext(false);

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
 * manda teclas), Enter e Espaço fazem o gesto inteiro de uma vez.
 */
export function pieceA11y(action: Action, onAct: () => void) {
  return {
    role: 'button',
    tabIndex: 0,
    'aria-label': ACTIONS[action].word,
    'aria-describedby': `gesto-${action}`,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
      e.stopPropagation(); // senão o atalho global de teclado também dispara
      onAct();
    },
  };
}

/** Quanto tempo depois de um toque (ou do mouse) um clique ainda é desse toque. */
const TOUCH_CLICK_MS = 600;

/**
 * Clique sem toque na tela: o toque duplo do TalkBack e a seleção do Acesso por interruptor do
 * Android mandam só um clique, sem pointerdown, e as peças de arrastar não respondem a clique.
 * Ponha `track` em volta das peças; no clique, `assisted()` diz se ele veio assim, e aí ele vale
 * como o gesto inteiro. O clique de um toque de verdade chega logo depois do pointerup: não conta
 * de novo (o Bate!, que vale ao encostar, já contou; o Gira! só tocado continua não contando).
 */
export function useAssistedClick() {
  const last = useRef(-Infinity);
  const mark = () => {
    last.current = performance.now();
  };
  return {
    track: { onPointerDownCapture: mark, onPointerUpCapture: mark, onPointerCancelCapture: mark },
    assisted: () => performance.now() - last.current > TOUCH_CLICK_MS,
  };
}

/** Descrição do gesto, só para o leitor de tela (referenciada por `aria-describedby`). */
export function GestureDesc({ action }: { action: Action }) {
  const oneTap = useContext(OneTap);
  return (
    <span id={`gesto-${action}`} className="sr-only">
      {oneTap ? 'toque' : GESTURE[action]}
    </span>
  );
}

/** Emoji decorativo ao lado de um texto: o leitor de tela não lê ("botão play Continuar"). */
export function Emoji({ children }: { children: ReactNode }) {
  return <span aria-hidden="true">{children}</span>;
}
