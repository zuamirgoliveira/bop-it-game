import type { MotionAction } from './motion';

export type Action =
  | 'bop' | 'twist' | 'pull'
  | 'selfie' | 'hammer' | 'sing' | 'golf' | 'pop' | 'scrub' | 'flick'
  | MotionAction
  | 'shout';

export const ACTIONS: Record<Action, { word: string; key: string[]; lang?: string; hint?: string }> = {
  bop: { word: 'Bate!', key: [' ', 'Space'] },
  twist: { word: 'Gira!', key: ['a', 'd', 'ArrowLeft', 'ArrowRight'] },
  pull: { word: 'Puxa!', key: ['s', 'ArrowDown'] },
  selfie: { word: 'Selfie!', key: ['e'] },
  hammer: { word: 'Martela!', key: ['g'] },
  sing: { word: 'Canta!', key: ['j'] },
  golf: { word: 'Tacada!', key: ['k'] },
  pop: { word: 'Estoura!', key: ['q'] },
  scrub: { word: 'Limpa!', key: ['r'] },
  flick: { word: 'Peteleco!', key: ['y'] },
  shout: { word: 'Grita!', key: ['u'], hint: 'Grite bem alto!' },
  // movimento (sensor) — `hint`, a instrução, aparece embaixo do comando na partida
  drink: { word: 'Bebe!', key: ['w'], hint: 'Incline como um copo!' },
  cradle: { word: 'Nina!', key: ['h'], hint: 'Balance devagar!' },
  answer: { word: 'Atende!', key: ['t'], hint: 'Gire de lado!' },
  saw: { word: 'Serra!', key: ['f'], hint: 'Sacuda pra frente e pra trás!' },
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

/** Predefinição Desafio: a cada quantos pontos as peças trocam de lugar no tabuleiro. */
export const SHUFFLE_EVERY = 20;

/**
 * Peças trocando de lugar (Desafio): uma ordem nova do tabuleiro em que nenhuma peça fica onde
 * estava, para a troca ser vista. As de `fixed` não saem do lugar (no Ação, o Bate! no centro).
 * As células vazias e os encaixes com cadeado também trocam: são lugares do tabuleiro.
 */
export function shuffleBoard(board: readonly Action[], fixed: readonly Action[] = [], rng: () => number = Math.random): Action[] {
  const places = board.flatMap((a, i) => (fixed.includes(a) ? [] : [i]));
  const moving = places.map((i) => board[i]);
  const out = [...board];
  if (moving.length < 2) return out;
  let order: Action[] | null = null;
  for (let tries = 0; tries < 20 && !order; tries++) {
    const o = shuffle(moving, rng);
    if (o.every((a, k) => a !== moving[k])) order = o;
  }
  // sem sorte nas tentativas: andar uma casa também tira todas do lugar
  const final = order ?? [...moving.slice(1), moving[0]];
  places.forEach((i, k) => (out[i] = final[k]));
  return out;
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
