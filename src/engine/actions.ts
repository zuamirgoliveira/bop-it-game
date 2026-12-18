import type { MotionAction } from './motion';

export type Action =
  | 'bop' | 'twist' | 'pull'
  | 'selfie' | 'hammer' | 'sing' | 'golf' | 'pop' | 'scrub' | 'flick'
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
  pop: { word: 'Estoura!', icon: '🎈', key: ['q'] },
  scrub: { word: 'Limpa!', icon: '🧽', key: ['r'] },
  flick: { word: 'Peteleco!', icon: '👆', key: ['y'] },
  shout: { word: 'Grita!', icon: '📣', key: ['u'], hint: 'Grite bem alto!' },
  // movimento (sensor) — `hint` aparece no cartão da peça
  drink: { word: 'Bebe!', icon: '🥤', key: ['w'], hint: 'Incline como um copo!' },
  cradle: { word: 'Nina!', icon: '👶', key: ['h'], hint: 'Balance devagar!' },
  answer: { word: 'Atende!', icon: '📞', key: ['t'], hint: 'Gire de lado!' },
  saw: { word: 'Serra!', icon: '🪚', key: ['f'], hint: 'Sacuda pra frente e pra trás!' },
};

/** Falas que podem ter voz gravada: os comandos e o "Passa!". */
export type VoiceKey = Action | 'pass';
export const voiceWord = (k: VoiceKey) => (k === 'pass' ? 'Passa!' : ACTIONS[k].word);
export const voiceLang = (k: VoiceKey) => (k === 'pass' ? undefined : ACTIONS[k].lang);

export const CLASSIC_POOL: Action[] = ['bop', 'twist', 'pull'];

export const MOTION_ACTIONS: MotionAction[] = ['drink', 'cradle', 'answer', 'saw'];
export const isMotion = (a: Action): a is MotionAction => (MOTION_ACTIONS as Action[]).includes(a);

/**
 * Durante uma ação de sensor (com o sensor funcionando), toques nas peças são
 * ignorados: quem segura o tablet com as duas mãos encosta na tela sem querer.
 * Sem o sensor, o cartão vira botão e o toque volta a valer (inclusive como erro).
 */
export function touchIgnored(command: Action | null, sensors: { motion: boolean; mic: boolean }): boolean {
  if (!command) return false;
  if (isMotion(command)) return sensors.motion;
  if (command === 'shout') return sensors.mic;
  return false;
}

/**
 * Ações extras em 3 níveis de dificuldade. A ordem de liberação muda a cada
 * partida dentro de cada nível, mas as fáceis sempre vêm antes das difíceis.
 */
export const EXTRA_TIERS: Action[][] = [
  ['selfie', 'pop', 'flick', 'drink'], // fáceis
  ['hammer', 'sing', 'cradle', 'shout'], // médias
  ['answer', 'golf', 'saw', 'scrub'], // difíceis
];

/** Ordem padrão (sem embaralhar): também é a ordem das peças na tela. */
export const EXTRAS: Action[] = EXTRA_TIERS.flat();

export const ALL_ACTIONS: Action[] = [...CLASSIC_POOL, ...EXTRAS];
export const VOICE_KEYS: VoiceKey[] = [...ALL_ACTIONS, 'pass'];

export const UNLOCK_EVERY = 10;

/** Embaralhamento de Fisher–Yates (não altera o original). */
export function shuffle<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Ordem de liberação de uma partida: cada nível embaralhado, fáceis primeiro. */
export function createUnlockOrder(rng: () => number = Math.random): Action[] {
  return EXTRA_TIERS.flatMap((tier) => shuffle(tier, rng));
}

/**
 * Modo Ação: todas as peças ficam na tela desde o início, mas só as liberadas
 * são pedidas. As 3 clássicas valem desde o começo; a cada 10 pontos uma extra
 * entra no sorteio e fica (acumula) — aos 120 pontos todas estão em jogo.
 */
export function actionModePool(score: number, order: Action[] = EXTRAS): Action[] {
  const n = Math.min(order.length, Math.floor(score / UNLOCK_EVERY));
  return [...CLASSIC_POOL, ...order.slice(0, n)];
}

/**
 * "Saco embaralhado": todas as ações em jogo saem uma vez (em ordem aleatória)
 * antes de qualquer uma repetir, e nunca a mesma duas vezes seguidas.
 */
export class CommandBag {
  private bag: Action[] = [];
  constructor(private rng: () => number = Math.random) {}

  /** Descarta o saco atual (ex.: ao liberar uma ação, para ela entrar já no próximo). */
  reset() {
    this.bag = [];
  }

  next(pool: Action[], last: Action | undefined): Action {
    this.bag = this.bag.filter((a) => pool.includes(a)); // descarta ações que saíram do jogo
    if (!this.bag.length) this.bag = shuffle(pool, this.rng);
    let i = this.bag.findIndex((a) => a !== last);
    if (i < 0) {
      // só sobrou a mesma do último comando: começa um saco novo sem ela no topo
      this.bag = shuffle(pool, this.rng);
      i = Math.max(0, this.bag.findIndex((a) => a !== last));
    }
    return this.bag.splice(i, 1)[0];
  }

}
