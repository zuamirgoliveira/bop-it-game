import { describe, expect, it } from 'vitest';
import { Game, KIDS_CONFIG, GameEvent } from './game';
import { ALL_ACTIONS, actionModePool, nextAction } from './actions';

/** Avança o jogo em passos de 25 ms, como o runner real. */
function run(g: Game, from: number, to: number) {
  const ev: GameEvent[] = [];
  for (let t = from; t <= to; t += 0.025) {
    const step = g.advance(t, t + 0.1);
    ev.push(...step);
    if (step.some((e) => e.type === 'command' || e.type === 'fail')) break;
  }
  return ev;
}

describe('Game', () => {
  it('faz contagem de entrada e emite os 3 primeiros comandos em ordem', () => {
    const g = new Game(KIDS_CONFIG, () => 0);
    g.start(0);
    const ev = run(g, 0, 4 * g.spb);
    const cmd = ev.find((e) => e.type === 'command');
    expect(cmd).toMatchObject({ action: 'bop' });
    expect(cmd!.time).toBeCloseTo(4 * (60 / 85));

    const order: string[] = [];
    let t = cmd!.time;
    let next = cmd as Extract<GameEvent, { type: 'command' }>;
    for (let i = 0; i < 3; i++) {
      order.push(next.action);
      t = next.time + 0.3;
      g.input(next.action, t);
      next = run(g, t, t + 3).find((e) => e.type === 'command') as typeof next;
    }
    expect(order).toEqual(['bop', 'twist', 'pull']);
  });

  it('erra por ação errada, estouro de tempo e toque antecipado', () => {
    const mk = () => {
      const g = new Game(KIDS_CONFIG, () => 0);
      g.start(0);
      const c = run(g, 0, 3).find((e) => e.type === 'command')!;
      return { g, c };
    };
    let { g, c } = mk();
    expect(g.input('pull', c.time + 0.2)[0]).toMatchObject({ type: 'fail', reason: 'wrong' });

    ({ g, c } = mk());
    const ev = run(g, 3, c.time + 3 * g.spb + 0.1);
    expect(ev.at(-1)).toMatchObject({ type: 'fail', reason: 'timeout' });

    ({ g, c } = mk());
    g.input('bop', c.time + 0.2);
    // próximo comando ainda não soou
    expect(g.input('twist', c.time + 0.25)[0]).toMatchObject({ type: 'fail', reason: 'early' });
  });

  it('acelera a cada 5 acertos sem passar do teto', () => {
    const g = new Game({ ...KIDS_CONFIG, maxBpm: 95 }, () => 0);
    g.start(0);
    let t = 0;
    for (let i = 0; i < 20; i++) {
      const c = run(g, t, t + 4).find((e) => e.type === 'command') as Extract<GameEvent, { type: 'command' }>;
      t = c.time + 0.2;
      g.input(c.action, t);
    }
    expect(g.score).toBe(20);
    expect(g.bpm).toBe(95);
  });
});

describe('modo Ação', () => {
  it('libera uma extra a cada 10 pontos e acumula até todas', () => {
    expect(actionModePool(9)).toEqual(['bop', 'twist', 'pull']);
    expect(actionModePool(10)).toEqual(['bop', 'twist', 'pull', 'selfie']);
    expect(actionModePool(30)).toEqual(['bop', 'twist', 'pull', 'selfie', 'drink', 'hammer']);
    expect(actionModePool(40)).toEqual(['bop', 'twist', 'pull', 'selfie', 'drink', 'hammer', 'flick']);
    expect(actionModePool(110)).not.toEqual(ALL_ACTIONS);
    expect(actionModePool(120)).toEqual(ALL_ACTIONS);
    expect(actionModePool(250)).toEqual(ALL_ACTIONS);
  });

  it('tocar numa peça ainda não liberada é erro', () => {
    const g = new Game({ ...KIDS_CONFIG, pool: actionModePool }, () => 0);
    g.start(0);
    const c = run(g, 0, 4).find((e) => e.type === 'command')!;
    expect(g.input('whip', c.time + 0.2)[0]).toMatchObject({ type: 'fail', reason: 'wrong', got: 'whip' });
  });

  it('dá prazo extra às ações de movimento', () => {
    const g = new Game({ ...KIDS_CONFIG, pool: ['drink'] }, () => 0);
    g.start(0);
    const c = run(g, 0, 4).find((e) => e.type === 'command')!;
    // 3 batidas normais não estouram; 3 + 2 sim
    expect(run(g, 4, c.time + 4.5 * g.spb).some((e) => e.type === 'fail')).toBe(false);
    expect(run(g, c.time + 4.5 * g.spb, c.time + 5.5 * g.spb).at(-1)).toMatchObject({ type: 'fail', reason: 'timeout' });
  });

  it('pede a ação nova logo depois de liberada', () => {
    const g = new Game({ ...KIDS_CONFIG, pool: actionModePool }, () => 0);
    g.start(0);
    let t = 0;
    const seq: string[] = [];
    for (let i = 0; i < 11; i++) {
      const c = run(g, t, t + 4).find((e) => e.type === 'command') as Extract<GameEvent, { type: 'command' }>;
      seq.push(c.action);
      t = c.time + 0.2;
      g.input(c.action, t);
    }
    expect(seq.slice(0, 3)).toEqual(['bop', 'twist', 'pull']);
    expect(seq[10]).toBe('selfie');
  });
});

describe('nextAction', () => {
  it('nunca repete a mesma ação 3 vezes', () => {
    for (let i = 0; i < 200; i++) {
      expect(nextAction(['bop', 'bop'], ['bop', 'twist', 'pull'])).not.toBe('bop');
    }
  });
});
