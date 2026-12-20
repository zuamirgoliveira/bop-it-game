/**
 * Cooperativo (modo-jogo.md, seção 2) — TypeScript puro. Duas pessoas, o tablet deitado na mesa
 * entre elas, cada uma dona das peças do seu lado da tela; o time joga junto, contra o relógio.
 * Só peças de toque: mexer o tablet atrapalharia o outro, e não haveria como saber quem gritou.
 */
import { CLASSIC_POOL, EXTRA_TIERS, isMotion, shuffle, type Action } from './actions';
import { KIDS_CONFIG } from './game';
import { HELP, type Player } from './players';
import type { Keys } from './keys';
import type { Accel, Errors, Tuning } from './tuning';

/** As peças extras de toque, nos mesmos níveis do Ação (fáceis, médias, difíceis). */
export const COOP_TIERS: Action[][] = EXTRA_TIERS.map((t) => t.filter((a) => !isMotion(a) && a !== 'shout'));

/** Ordem de liberação de uma partida: cada nível embaralhado, as fáceis primeiro (como no Ação). */
export function createCoopOrder(rng: () => number = Math.random): Action[] {
  return COOP_TIERS.flatMap((tier) => shuffle(tier, rng));
}

/** Lado da tela: 0 = o de baixo (o 1º da lista, de frente para a tela); 1 = o de cima, girado. */
export type Side = 0 | 1;
export type Sides = [Action[], Action[]];

/**
 * As peças de cada lado, na ordem em que entram em jogo: as 3 clássicas e depois a ordem de
 * liberação, alternando os lados (Bate! embaixo, Gira! em cima, Puxa! embaixo...). Com uma peça
 * nova a cada 10 pontos, cada lado ganha uma de cada vez, até 5 de cada.
 */
export function coopSides(order: Action[]): Sides {
  const all = [...CLASSIC_POOL, ...order];
  return [all.filter((_, i) => i % 2 === 0), all.filter((_, i) => i % 2 === 1)];
}

/** De que lado está a peça. */
export const sideOf = (a: Action, sides: Sides): Side => (sides[1].includes(a) ? 1 : 0);

/** Do mais calmo para o mais exigente. */
const ACCEL_CALM: Accel[] = ['nao', 'devagar', 'normal'];
const ERRORS_CALM: Errors[] = ['sem-fim', 'vidas', 'acaba'];
const calmer = <T>(order: T[], a: T, b: T) => order[Math.min(order.indexOf(a), order.indexOf(b))];

/**
 * O ritmo do time: o mais calmo dos dois em cada campo (velocidade no começo e máxima, aceleração
 * e o que acontece no erro). Num time de criança e adulto, vale o da criança.
 */
export function coopTuning(a: Tuning, b: Tuning): Pick<Tuning, 'startBpm' | 'maxBpm' | 'accel' | 'errors'> {
  return {
    startBpm: Math.min(a.startBpm, b.startBpm),
    maxBpm: Math.min(a.maxBpm, b.maxBpm),
    accel: calmer(ACCEL_CALM, a.accel, b.accel),
    errors: calmer(ERRORS_CALM, a.errors, b.errors),
  };
}

/**
 * Prazo extra de cada peça: o de sempre (o Limpa! ganha 1) mais o Tempo extra de quem é dono dela.
 * Assim, cada comando tem o tempo de quem vai responder.
 */
export function coopExtraBeats(sides: Sides, players: [Player, Player]): Partial<Record<Action, number>> {
  const out: Partial<Record<Action, number>> = {};
  for (const side of [0, 1] as Side[])
    for (const a of sides[side]) out[a] = (KIDS_CONFIG.extraBeats?.[a] ?? 0) + HELP[players[side].help].extraBeats;
  return out;
}

/**
 * Teclas e acionadores no Cooperativo: as teclas escolhidas de cada um, só nas peças do seu lado.
 * Se os dois escolheram a mesma tecla, ela fica com quem está embaixo (o 1º).
 */
export function coopKeys(sides: Sides, keys: [Keys, Keys]): Keys {
  const out: Keys = {};
  const used = new Set<string>();
  for (const side of [0, 1] as Side[])
    for (const a of sides[side]) {
      const k = keys[side][a];
      if (k && !used.has(k)) {
        out[a] = k;
        used.add(k);
      }
    }
  return out;
}
