import { createContext, useContext } from 'react';

/**
 * Cooperativo: a metade de cima da tela fica girada 180°, de frente para quem está do outro lado
 * da mesa. Os eventos do dedo chegam em coordenadas da tela, então, ali, "para baixo" de quem joga
 * é "para cima" na tela. As peças com direção (Puxa!, Tacada!, Peteleco!, Limpa!) leem este
 * contexto e invertem a conta. O Gira! não precisa: a diferença de ângulo é a mesma.
 */
export const Flip = createContext(false);

/** 1 na tela normal; -1 na metade girada (multiplica o deslocamento do dedo). */
export function useFlip() {
  return useContext(Flip) ? -1 : 1;
}
