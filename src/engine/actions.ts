import type { MotionAction } from './motion';

export type Action =
  | 'bop' | 'twist' | 'pull'
  | 'selfie' | 'hammer' | 'sing' | 'golf' | 'whip' | 'comb'
  | MotionAction;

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
  'selfie', 'drink', 'hammer', 'cradle', 'sing', 'answer', 'golf', 'saw', 'comb', 'whip',
];

export const ALL_ACTIONS: Action[] = [...CLASSIC_POOL, ...EXTRAS];

export const UNLOCK_EVERY = 10;
export const MAX_ACTIVE_EXTRAS = 3;

/**
 * Modo Ação: as 3 clássicas sempre ativas; a cada 10 pontos entra uma extra
 * e no máximo 3 extras ficam ativas ao mesmo tempo (a mais antiga sai).
 */
export function actionModePool(score: number): Action[] {
  const n = Math.floor(score / UNLOCK_EVERY);
  const unlocked = Array.from({ length: n }, (_, i) => EXTRAS[i % EXTRAS.length]);
  return [...CLASSIC_POOL, ...unlocked.slice(-MAX_ACTIVE_EXTRAS)];
}

/** Sorteia a próxima ação evitando 3 iguais seguidas. */
export function nextAction(history: Action[], pool: Action[], rng: () => number = Math.random): Action {
  const [a, b] = history.slice(-2);
  const options = a && a === b ? pool.filter((p) => p !== a) : pool;
  return options[Math.floor(rng() * options.length)];
}
