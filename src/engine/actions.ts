export type Action = 'bop' | 'twist' | 'pull' | 'selfie' | 'hammer' | 'sing' | 'golf' | 'whip';

export const ACTIONS: Record<Action, { word: string; icon: string; key: string[]; lang?: string }> = {
  bop: { word: 'Bop it!', icon: '🔴', key: [' ', 'Space'], lang: 'en-US' },
  twist: { word: 'Gira!', icon: '🔄', key: ['a', 'd', 'ArrowLeft', 'ArrowRight'] },
  pull: { word: 'Puxa!', icon: '⬇️', key: ['s', 'ArrowDown'] },
  selfie: { word: 'Selfie!', icon: '📸', key: ['e'] },
  hammer: { word: 'Martela!', icon: '🔨', key: ['g'] },
  sing: { word: 'Canta!', icon: '🎤', key: ['j'] },
  golf: { word: 'Tacada!', icon: '⛳', key: ['k'] },
  whip: { word: 'Chicoteia!', icon: '〰️', key: ['q'] },
};

export const CLASSIC_POOL: Action[] = ['bop', 'twist', 'pull'];

/** Ações extras por toque, na ordem em que vão sendo liberadas (mais fácil primeiro). */
export const TOUCH_EXTRAS: Action[] = ['selfie', 'hammer', 'sing', 'golf', 'whip'];

export const ALL_ACTIONS: Action[] = [...CLASSIC_POOL, ...TOUCH_EXTRAS];

export const UNLOCK_EVERY = 10;
export const MAX_ACTIVE_EXTRAS = 3;

/**
 * Modo Ação: as 3 clássicas sempre ativas; a cada 10 pontos entra uma extra
 * e no máximo 3 extras ficam ativas ao mesmo tempo (a mais antiga sai).
 */
export function actionModePool(score: number): Action[] {
  const n = Math.floor(score / UNLOCK_EVERY);
  const unlocked = Array.from({ length: n }, (_, i) => TOUCH_EXTRAS[i % TOUCH_EXTRAS.length]);
  return [...CLASSIC_POOL, ...unlocked.slice(-MAX_ACTIVE_EXTRAS)];
}

/** Sorteia a próxima ação evitando 3 iguais seguidas. */
export function nextAction(history: Action[], pool: Action[], rng: () => number = Math.random): Action {
  const [a, b] = history.slice(-2);
  const options = a && a === b ? pool.filter((p) => p !== a) : pool;
  return options[Math.floor(rng() * options.length)];
}
