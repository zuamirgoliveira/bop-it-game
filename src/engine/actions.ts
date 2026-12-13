import type { MotionAction } from './motion';

export type Action =
  | 'bop' | 'twist' | 'pull'
  | 'selfie' | 'hammer' | 'sing' | 'golf' | 'whip' | 'comb' | 'flick'
  | MotionAction
  | 'shout';

export const ACTIONS: Record<Action, { word: string; icon: string; key: string[]; lang?: string; hint?: string }> = {
  bop: { word: 'Bate!', icon: '🔴', key: [' ', 'Space'] },
  twist: { word: 'Gira!', icon: '🔄', key: ['a', 'd', 'ArrowLeft', 'ArrowRight'] },
  pull: { word: 'Puxa!', icon: '⬇️', key: ['s', 'ArrowDown'] },
  selfie: { word: 'Selfie!', icon: '📸', key: ['e'] },
  hammer: { word: 'Martela!', icon: '🔨', key: ['g'] },
  sing: { word: 'Canta!', icon: '🎤', key: ['j'] },
  golf: { word: 'Tacada!', icon: '⛳', key: ['k'] },
  whip: { word: 'Chicoteia!', icon: '〰️', key: ['q'] },
  comb: { word: 'Penteia!', icon: '🪮', key: ['r'] },
  flick: { word: 'Peteleco!', icon: '👆', key: ['y'] },
  shout: { word: 'Grita!', icon: '📣', key: ['u'], hint: 'Grite bem alto!' },
  // movimento (sensor) — `hint` aparece no cartão da peça
  drink: { word: 'Bebe!', icon: '🥤', key: ['w'], hint: 'Incline como um copo!' },
  cradle: { word: 'Nina!', icon: '👶', key: ['h'], hint: 'Balance devagar!' },
  answer: { word: 'Atende!', icon: '📞', key: ['t'], hint: 'Gire de lado!' },
  saw: { word: 'Serra!', icon: '🪚', key: ['f'], hint: 'Sacuda pra frente e pra trás!' },
};

export const CLASSIC_POOL: Action[] = ['bop', 'twist', 'pull'];

export const MOTION_ACTIONS: MotionAction[] = ['drink', 'cradle', 'answer', 'saw'];
export const isMotion = (a: Action): a is MotionAction => (MOTION_ACTIONS as Action[]).includes(a);

/** Ações extras na ordem em que são liberadas: alterna toque e movimento, mais fácil primeiro. */
export const EXTRAS: Action[] = [
  'selfie', 'drink', 'hammer', 'flick', 'cradle', 'sing', 'shout', 'answer', 'golf', 'saw', 'comb', 'whip',
];

export const ALL_ACTIONS: Action[] = [...CLASSIC_POOL, ...EXTRAS];

export const UNLOCK_EVERY = 10;

/**
 * Modo Ação: todas as peças ficam na tela desde o início, mas só as liberadas
 * são pedidas. As 3 clássicas valem desde o começo; a cada 10 pontos uma extra
 * entra no sorteio e fica (acumula) — aos 120 pontos todas estão em jogo.
 */
export function actionModePool(score: number): Action[] {
  const n = Math.min(EXTRAS.length, Math.floor(score / UNLOCK_EVERY));
  return [...CLASSIC_POOL, ...EXTRAS.slice(0, n)];
}

/** Sorteia a próxima ação evitando 3 iguais seguidas. */
export function nextAction(history: Action[], pool: Action[], rng: () => number = Math.random): Action {
  const [a, b] = history.slice(-2);
  const options = a && a === b ? pool.filter((p) => p !== a) : pool;
  return options[Math.floor(rng() * options.length)];
}
