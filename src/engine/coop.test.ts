import { describe, expect, it } from 'vitest';
import { type Action, CLASSIC_POOL, actionModePool, isMotion } from './actions';
import { COOP_TIERS, coopExtraBeats, coopKeys, coopSides, coopTuning, createCoopOrder, sideOf } from './coop';
import { ACTION_CONFIG, Game, NEW_ACTION_EXTRA_BEATS, NEW_ACTION_REQUESTS, type GameEvent } from './game';
import type { Player } from './players';
import { NORMAL_TUNING, PRESETS, applyTuning, tuningOf } from './tuning';

/** Avança o jogo em passos de 25 ms, como o runner real, até o primeiro comando ou erro. */
function run(g: Game, from: number, to: number) {
  const ev: GameEvent[] = [];
  for (let t = from; t <= to; t += 0.025) {
    const step = g.advance(t, t + 0.1);
    ev.push(...step);
    if (step.some((e) => e.type === 'command' || e.type === 'fail')) break;
  }
  return ev;
}
type Command = Extract<GameEvent, { type: 'command' }>;

/** Gerador determinístico (os sorteios dos testes se repetem). */
function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const player = (id: string, p: Partial<Player> = {}): Player => ({ id, name: id, avatar: '🦁', color: '#fff', help: 'nenhuma', ...p });

describe('Cooperativo', () => {
  it('só peças de toque, as fáceis antes das difíceis', () => {
    const order = createCoopOrder(seeded(3));
    expect(order).toHaveLength(7);
    expect(order.some((a) => isMotion(a) || a === 'shout')).toBe(false);
    expect(new Set(order).size).toBe(7);
    // cada nível vem inteiro antes do seguinte
    let i = 0;
    for (const tier of COOP_TIERS) {
      expect([...order.slice(i, i + tier.length)].sort()).toEqual([...tier].sort());
      i += tier.length;
    }
  });

  it('reparte as 10 peças, 5 de cada lado, sem repetir, alternando na ordem em que entram', () => {
    const order = createCoopOrder(seeded(7));
    const sides = coopSides(order);
    expect(sides[0]).toHaveLength(5);
    expect(sides[1]).toHaveLength(5);
    expect(new Set([...sides[0], ...sides[1]]).size).toBe(10);
    expect(sides[0].slice(0, 2)).toEqual(['bop', 'pull']);
    expect(sides[1][0]).toBe('twist');
    // a cada 10 pontos entra uma peça, e os lados se revezam: nenhum fica com 2 a mais que o outro
    for (let score = 0; score <= 80; score += 10) {
      const pool = actionModePool(score, order);
      const n0 = pool.filter((a) => sideOf(a, sides) === 0).length;
      const n1 = pool.length - n0;
      expect(Math.abs(n0 - n1)).toBeLessThanOrEqual(1);
    }
    expect(actionModePool(0, order)).toEqual(CLASSIC_POOL);
  });

  it('o ritmo do time é o mais calmo dos dois', () => {
    const crianca = tuningOf({ tune: PRESETS.comecando.tune });
    const adulto = tuningOf({ tune: PRESETS.desafio.tune });
    expect(coopTuning(crianca, adulto)).toEqual({ startBpm: 70, maxBpm: 110, accel: 'devagar', errors: 'vidas' });
    expect(coopTuning(adulto, NORMAL_TUNING)).toEqual({ startBpm: 85, maxBpm: 140, accel: 'normal', errors: 'acaba' });
    expect(coopTuning({ ...NORMAL_TUNING, errors: 'sem-fim' }, adulto).errors).toBe('sem-fim');
    expect(coopTuning({ ...NORMAL_TUNING, accel: 'nao' }, adulto).accel).toBe('nao');
  });

  it('cada peça tem o Tempo extra de quem é dono dela', () => {
    const sides = coopSides(createCoopOrder(seeded(5)));
    const extra = coopExtraBeats(sides, [player('a', { help: 'muita' }), player('b')]);
    for (const a of sides[0]) expect(extra[a]).toBe(a === 'scrub' ? 3 : 2);
    for (const a of sides[1]) expect(extra[a]).toBe(a === 'scrub' ? 1 : 0);
  });

  it('uma partida com as peças do time: cada comando tem o prazo de quem é dono da peça', () => {
    const order = createCoopOrder(seeded(11));
    const sides = coopSides(order);
    const players: [Player, Player] = [player('a', { help: 'muita' }), player('b')];
    const team = coopTuning(tuningOf(players[0]), tuningOf(players[1]));
    const g = new Game(
      applyTuning({ ...ACTION_CONFIG, pool: (score: number) => actionModePool(score, order), extraBeats: coopExtraBeats(sides, players) }, team),
      seeded(2),
    );
    // os dois já sabem todas as peças (quem não sabe ganha o prazo de peça nova, como no runner)
    g.setLearning([]);
    g.setIgnoreEarly(true);
    g.start(0);
    let t = 0;
    const asked = new Map<Action, number>();
    for (let i = 0; i < 25; i++) {
      const cmd = run(g, t, t + 10).find((e) => e.type === 'command') as Command;
      expect(cmd).toBeTruthy();
      const side = sideOf(cmd.action, sides);
      const n = (asked.get(cmd.action) ?? 0) + 1;
      asked.set(cmd.action, n);
      // 3 batidas, o Tempo extra do dono (+2 no lado de baixo), o do Limpa! e, nos primeiros pedidos
      // de cada peça liberada depois das 3 do começo, o prazo de peça nova
      const novelty = !CLASSIC_POOL.includes(cmd.action) && n <= NEW_ACTION_REQUESTS ? NEW_ACTION_EXTRA_BEATS : 0;
      const beats = (cmd.deadline - cmd.time) / g.spb;
      expect(beats).toBeCloseTo(3 + (side === 0 ? 2 : 0) + (cmd.action === 'scrub' ? 1 : 0) + novelty, 1);
      // tocar antes da hora não conta (o comando seguinte ainda não foi ouvido)
      expect(g.input(cmd.action, cmd.time - 0.5)).toEqual([]);
      t = cmd.time + 0.3;
      expect(g.input(cmd.action, t).some((e) => e.type === 'hit')).toBe(true);
    }
    expect(g.score).toBe(25);
    // aos 20 pontos, 5 peças: 3 de baixo e 2 de cima
    expect(g.pool.filter((a) => sideOf(a, sides) === 0)).toHaveLength(3);
    expect(g.pool.filter((a) => sideOf(a, sides) === 1)).toHaveLength(2);
  });

  it('teclas: cada um nas peças do seu lado; tecla repetida fica com quem está embaixo', () => {
    const sides = coopSides(['selfie', 'pop', 'flick', 'hammer', 'sing', 'golf', 'scrub']);
    // embaixo: Bate!, Puxa!…; em cima: Gira!…
    const keys = coopKeys(sides, [
      { bop: 'Digit1', twist: 'Digit9', pull: 'Space' },
      { twist: 'Digit2', bop: 'Digit8', selfie: 'Space' },
    ]);
    expect(keys).toEqual({ bop: 'Digit1', pull: 'Space', twist: 'Digit2' });
  });
});
