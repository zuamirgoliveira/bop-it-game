export type Action = 'bop' | 'twist' | 'pull';

export const ACTIONS: Record<Action, { word: string; icon: string; key: string[]; lang?: string }> = {
  bop: { word: 'Bop it!', icon: '🔴', key: [' ', 'Space'], lang: 'en-US' },
  twist: { word: 'Gira!', icon: '🔄', key: ['a', 'd', 'ArrowLeft', 'ArrowRight'] },
  pull: { word: 'Puxa!', icon: '⬇️', key: ['s', 'ArrowDown'] },
};

export const CLASSIC_POOL: Action[] = ['bop', 'twist', 'pull'];

/** Sorteia a próxima ação evitando 3 iguais seguidas. */
export function nextAction(history: Action[], pool: Action[], rng: () => number = Math.random): Action {
  const [a, b] = history.slice(-2);
  const options = a && a === b ? pool.filter((p) => p !== a) : pool;
  return options[Math.floor(rng() * options.length)];
}
