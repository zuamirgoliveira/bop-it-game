import { describe, expect, it } from 'vitest';
import { Game, KIDS_CONFIG, GameEvent } from './game';
import {
  ALL_ACTIONS, Action, CLASSIC_POOL, CommandBag, EXTRA_TIERS, UNLOCK_EVERY, actionModePool, createUnlockOrder, shuffleBoard,
  touchIgnored,
} from './actions';
import { ACTION_CONFIG, BOOST_COMMANDS, CLASSIC_CONFIG, NEW_ACTION_EXTRA_BEATS, SHUFFLE_EXTRA_BEATS } from './game';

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
    // a contagem que aparece na tela: 4, 3, 2, 1
    const counts = ev.flatMap((e) => (e.type === 'beat' && e.countin ? [e.count] : []));
    expect(counts).toEqual([4, 3, 2, 1]);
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
    expect(actionModePool(30)).toEqual(['bop', 'twist', 'pull', 'selfie', 'pop', 'flick']);
    expect(actionModePool(40)).toEqual(['bop', 'twist', 'pull', 'selfie', 'pop', 'flick', 'drink']);
    expect(actionModePool(110)).not.toEqual(ALL_ACTIONS);
    expect(actionModePool(120)).toEqual(ALL_ACTIONS);
    expect(actionModePool(250)).toEqual(ALL_ACTIONS);
  });

  it('tocar numa peça ainda não liberada é ignorado (não é erro)', () => {
    const g = new Game({ ...KIDS_CONFIG, pool: actionModePool }, () => 0);
    g.start(0);
    const c = run(g, 0, 4).find((e) => e.type === 'command') as Extract<GameEvent, { type: 'command' }>;
    expect(g.input('scrub', c.time + 0.2)).toEqual([]);
    expect(g.status).toBe('playing');
    expect(g.input(c.action, c.time + 0.3)[0]).toMatchObject({ type: 'hit' });
  });

  it('dá prazo extra aos primeiros pedidos de uma ação recém-liberada', () => {
    const g = new Game({ ...KIDS_CONFIG, pool: actionModePool }, () => 0);
    g.start(0);
    let t = 0;
    let c!: Extract<GameEvent, { type: 'command' }>;
    for (let i = 0; i <= UNLOCK_EVERY; i++) {
      c = run(g, t, t + 4).find((e) => e.type === 'command') as Extract<GameEvent, { type: 'command' }>;
      if (i < UNLOCK_EVERY) {
        t = c.time + 0.2;
        g.input(c.action, t);
      }
    }
    expect(c.action).toBe('selfie');
    // selfie normalmente teria 3 batidas; recém-liberada tem 3 + 2
    const limit = (3 + NEW_ACTION_EXTRA_BEATS) * g.spb;
    expect(c.deadline - c.time).toBeCloseTo(limit);
    expect(run(g, c.time, c.time + limit - 0.3 * g.spb).some((e) => e.type === 'fail')).toBe(false);
    expect(run(g, c.time + limit - 0.3 * g.spb, c.time + limit + 0.5 * g.spb).at(-1)).toMatchObject({ type: 'fail', reason: 'timeout' });
  });

  it('o comando leva o prazo (barra de tempo), com o extra da ação e o da vez', () => {
    // Bate! no começo da partida: 3 batidas (as primeiras peças não ganham o extra de ação nova)
    let g = new Game(KIDS_CONFIG, () => 0);
    g.start(0);
    let c = run(g, 0, 4).find((e) => e.type === 'command') as Extract<GameEvent, { type: 'command' }>;
    expect(c.deadline - c.time).toBeCloseTo(3 * g.spb);
    // ação de movimento (+2) com o Tempo extra de quem joga (+2)
    g = new Game({ ...KIDS_CONFIG, pool: ['drink'] }, () => 0);
    g.setTurnExtraBeats(2);
    g.start(0);
    c = run(g, 0, 4).find((e) => e.type === 'command') as Extract<GameEvent, { type: 'command' }>;
    expect(c.deadline - c.time).toBeCloseTo((3 + 2 + 2) * g.spb);
  });

  it('peça que quem joga ainda não sabe ganha o prazo de peça nova, até acertá-la', () => {
    type Cmd = Extract<GameEvent, { type: 'command' }>;
    const g = new Game(KIDS_CONFIG, () => 0);
    g.setLearning(['bop']);
    g.start(0);
    let c = run(g, 0, 4).find((e) => e.type === 'command') as Cmd;
    expect(c.action).toBe('bop');
    expect(c.deadline - c.time).toBeCloseTo((3 + NEW_ACTION_EXTRA_BEATS) * g.spb);
    // acertou (o runner tira a peça da lista): o próximo pedido do Bate! tem o prazo normal
    let t = c.time + 0.2;
    g.input('bop', t);
    g.setLearning([]);
    for (let i = 0; i < 12; i++) {
      c = run(g, t, t + 4).find((e) => e.type === 'command') as Cmd;
      if (c.action === 'bop') break;
      t = c.time + 0.2;
      g.input(c.action, t);
    }
    expect(c.action).toBe('bop');
    expect(c.deadline - c.time).toBeCloseTo(3 * g.spb);
  });

  it('as peças trocaram de lugar: só o comando seguinte ganha o prazo extra', () => {
    type Cmd = Extract<GameEvent, { type: 'command' }>;
    const g = new Game(KIDS_CONFIG, () => 0);
    g.start(0);
    let c = run(g, 0, 4).find((e) => e.type === 'command') as Cmd;
    let t = c.time + 0.2;
    g.input(c.action, t);
    g.extendNext(SHUFFLE_EXTRA_BEATS);
    c = run(g, t, t + 4).find((e) => e.type === 'command') as Cmd;
    expect(c.deadline - c.time).toBeCloseTo((3 + SHUFFLE_EXTRA_BEATS) * g.spb);
    t = c.time + 0.2;
    g.input(c.action, t);
    c = run(g, t, t + 4).find((e) => e.type === 'command') as Cmd;
    expect(c.deadline - c.time).toBeCloseTo(3 * g.spb);
  });

  it('peça recém-liberada que a pessoa também não sabe: o prazo extra não soma', () => {
    const g = new Game({ ...KIDS_CONFIG, pool: actionModePool }, () => 0);
    g.setLearning(['selfie']);
    g.start(0);
    let t = 0;
    let c!: Extract<GameEvent, { type: 'command' }>;
    for (let i = 0; i <= UNLOCK_EVERY; i++) {
      c = run(g, t, t + 4).find((e) => e.type === 'command') as Extract<GameEvent, { type: 'command' }>;
      if (i < UNLOCK_EVERY) {
        t = c.time + 0.2;
        g.input(c.action, t);
      }
    }
    expect(c.action).toBe('selfie');
    expect(c.deadline - c.time).toBeCloseTo((3 + NEW_ACTION_EXTRA_BEATS) * g.spb);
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
    for (let i = 0; i <= UNLOCK_EVERY; i++) {
      const c = run(g, t, t + 4).find((e) => e.type === 'command') as Extract<GameEvent, { type: 'command' }>;
      seq.push(c.action);
      t = c.time + 0.2;
      g.input(c.action, t);
    }
    expect(seq.slice(0, 3)).toEqual(['bop', 'twist', 'pull']);
    expect(seq[UNLOCK_EVERY]).toBe('selfie');
  });
});

/** Gerador pseudoaleatório determinístico para testes. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

describe('minidesafio (skipIntro)', () => {
  it('sorteia do saco desde o 1º comando, sem prazo de peça nova', () => {
    const pool: Action[] = ['selfie', 'pop', 'hammer', 'sing'];
    const firsts = new Set<Action>();
    for (let seed = 1; seed <= 8; seed++) {
      const g = new Game({ ...KIDS_CONFIG, startBpm: 60, maxBpm: 60, pool, skipIntro: true }, seeded(seed));
      g.start(0);
      const seen: Action[] = [];
      let t = 0;
      for (let i = 0; i < pool.length; i++) {
        const c = run(g, t, t + 10).find((e) => e.type === 'command') as Extract<GameEvent, { type: 'command' }>;
        // 3 batidas a 60 BPM: nada de prazo de novidade
        expect(c.deadline - c.time).toBeCloseTo(3);
        seen.push(c.action);
        t = c.time + 0.3;
        g.input(c.action, t);
      }
      // todas saem uma vez antes de repetir
      expect(new Set(seen).size).toBe(pool.length);
      firsts.add(seen[0]);
    }
    // e não sempre na ordem da lista
    expect(firsts.size).toBeGreaterThan(1);
  });
});

describe('saco embaralhado', () => {
  const pool: Action[] = ['bop', 'twist', 'pull', 'selfie', 'pop'];

  it('todas as ações saem uma vez antes de qualquer repetição', () => {
    const bag = new CommandBag(seeded(1));
    let last: Action | undefined;
    for (let round = 0; round < 20; round++) {
      const seen: Action[] = [];
      for (let i = 0; i < pool.length; i++) seen.push((last = bag.next(pool, last)));
      expect([...seen].sort()).toEqual([...pool].sort());
    }
  });

  it('nunca pede a mesma ação duas vezes seguidas', () => {
    const bag = new CommandBag(seeded(7));
    let last: Action | undefined;
    for (let i = 0; i < 500; i++) {
      const a = bag.next(pool, last);
      expect(a).not.toBe(last);
      last = a;
    }
  });
});

describe('ordem de liberação', () => {
  it('muda entre partidas, mas fáceis vêm antes das difíceis', () => {
    const a = createUnlockOrder(seeded(1));
    const b = createUnlockOrder(seeded(2));
    expect(a).not.toEqual(b);
    for (const order of [a, b]) {
      expect(order.slice(0, 4).sort()).toEqual([...EXTRA_TIERS[0]].sort());
      expect(order.slice(4, 8).sort()).toEqual([...EXTRA_TIERS[1]].sort());
      expect(order.slice(8).sort()).toEqual([...EXTRA_TIERS[2]].sort());
    }
  });
});

describe('desafio pós-teto (Clássico)', () => {
  it('no teto de BPM, a janela encolhe até o mínimo', () => {
    const g = new Game(CLASSIC_CONFIG, () => 0);
    g.start(0);
    let t = 0;
    for (let i = 0; i < 200; i++) {
      const c = run(g, t, t + 4).find((e) => e.type === 'command') as Extract<GameEvent, { type: 'command' }>;
      t = c.time + 0.1;
      g.input(c.action, t);
      if (i === 54) {
        expect(g.bpm).toBe(140);
        expect(g.windowBeats).toBe(3);
      }
    }
    expect(g.windowBeats).toBe(2.5);
  });
  it('o modo Ação acelera a cada 10 acertos (teto aos 110) e mantém a janela fixa', () => {
    const g = new Game(ACTION_CONFIG, () => 0);
    g.start(0);
    let t = 0;
    for (let i = 0; i < 120; i++) {
      const c = run(g, t, t + 4).find((e) => e.type === 'command') as Extract<GameEvent, { type: 'command' }>;
      t = c.time + 0.1;
      g.input(c.action, t);
      if (i === 39) expect(g.bpm).toBe(105);
      if (i === 108) expect(g.bpm).toBe(135);
    }
    expect(g.bpm).toBe(140);
    expect(g.windowBeats).toBe(3);
  });
});

describe('peso da novidade', () => {
  it('a ação recém-liberada aparece mais que as outras logo depois', () => {
    let boosted = 0;
    let others = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const g = new Game({ ...KIDS_CONFIG, pool: (sc) => actionModePool(sc).slice(0, 4) }, seeded(seed));
      g.start(0);
      let t = 0;
      const seq: string[] = [];
      for (let i = 0; i < UNLOCK_EVERY + 1 + BOOST_COMMANDS; i++) {
        const c = run(g, t, t + 4).find((e) => e.type === 'command') as Extract<GameEvent, { type: 'command' }>;
        seq.push(c.action);
        t = c.time + 0.2;
        g.input(c.action, t);
      }
      // entra 'selfie'; olha os comandos seguintes
      const after = seq.slice(UNLOCK_EVERY + 1);
      boosted += after.filter((a) => a === 'selfie').length;
      others += after.filter((a) => a === 'bop').length;
    }
    expect(boosted).toBeGreaterThan(others * 1.5);
  });
});

describe('Passa! (motor)', () => {
  type Cmd = Extract<GameEvent, { type: 'command' }>;
  /** Acerta comandos até o jogo emitir `pass`; devolve os eventos e o tempo. */
  function playUntilPass(g: Game, t0: number, max = 30) {
    let t = t0;
    for (let i = 0; i < max; i++) {
      const ev = runAny(g, t, t + 6);
      const pass = ev.find((e) => e.type === 'pass');
      if (pass) return { pass, hits: i, ev };
      const c = ev.find((e) => e.type === 'command') as Cmd;
      t = c.time + 0.2;
      g.input(c.action, t);
    }
    throw new Error('sem pass');
  }
  /** Como run(), mas também para no `pass`. */
  function runAny(g: Game, from: number, to: number) {
    const ev: GameEvent[] = [];
    for (let t = from; t <= to; t += 0.025) {
      const step = g.advance(t, t + 0.1);
      ev.push(...step);
      if (step.some((e) => e.type === 'command' || e.type === 'fail' || e.type === 'pass')) break;
    }
    return ev;
  }

  it('pede "Passa!" depois de 24 a 32 batidas de jogo, sempre num tempo 1', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const g = new Game({ ...KIDS_CONFIG, passEveryBeats: [24, 32] }, seeded(seed));
      g.start(0);
      const { pass, ev } = playUntilPass(g, 0);
      const beat = ev.filter((e) => e.type === 'beat').at(-1) as Extract<GameEvent, { type: 'beat' }>;
      expect(beat.time).toBeCloseTo(pass.time);
      expect(beat.index % 4).toBe(0);
      // batidas de jogo (sem a contagem) antes do pass: pelo menos 24, e no máximo
      // 32 + espera do tempo 1 + um comando pendente (folga de 8)
      const played = beat.index - KIDS_CONFIG.countInBeats;
      expect(played).toBeGreaterThanOrEqual(24);
      expect(played).toBeLessThanOrEqual(32 + 8);
    }
  });

  it('para no tempo 1 do pass, sem estourar prazo, e ignora toques', () => {
    const g = new Game({ ...KIDS_CONFIG, passEveryBeats: [8, 8] }, () => 0);
    g.start(0);
    const { pass } = playUntilPass(g, 0);
    const later = run(g, pass.time, pass.time + 30);
    const beats = later.filter((e) => e.type === 'beat');
    expect(beats.length).toBe(0); // a batida do pass é a última
    expect(later.some((e) => e.type === 'fail' || e.type === 'command')).toBe(false);
    expect(g.isPaused).toBe(true);
    expect(g.input('bop', pass.time + 5)).toEqual([]);
  });

  it('retoma no mesmo BPM, com contagem de 4 e prazo extra do jogador', () => {
    const g = new Game({ ...KIDS_CONFIG, passEveryBeats: [8, 8] }, () => 0);
    g.start(0);
    const { pass } = playUntilPass(g, 0);
    const bpm = g.bpm;
    run(g, pass.time, pass.time + 10);
    g.setTurnExtraBeats(2);
    const t = pass.time + 20;
    g.resume(t);
    const ev = run(g, t, t + 10);
    const countin = ev.flatMap((e) => (e.type === 'beat' && e.countin ? [e.count] : []));
    expect(countin).toEqual([4, 3, 2, 1]);
    expect(g.bpm).toBe(bpm);
    const c = ev.find((e) => e.type === 'command') as Cmd;
    expect(c.time).toBeCloseTo(t + 4 * g.spb);
    // janela 3 + 2 de ajuda: não estoura em 4,5 batidas, estoura depois de 5
    expect(run(g, c.time, c.time + 4.5 * g.spb).some((e) => e.type === 'fail')).toBe(false);
    expect(run(g, c.time + 4.5 * g.spb, c.time + 5.5 * g.spb).at(-1)).toMatchObject({ type: 'fail', reason: 'timeout' });
  });

  it('depois de um erro, handoff + resume continua a partida', () => {
    const g = new Game(KIDS_CONFIG, () => 0);
    g.start(0);
    const c = run(g, 0, 4).find((e) => e.type === 'command') as Cmd;
    g.input('pull', c.time + 0.1); // erro
    expect(g.status).toBe('over');
    g.handoff();
    expect(run(g, c.time, c.time + 10).length).toBe(0);
    g.resume(c.time + 20);
    expect(run(g, c.time + 20, c.time + 30).some((e) => e.type === 'command')).toBe(true);
  });
});

describe('touchIgnored', () => {
  const both = { motion: true, mic: true };
  it('ignora toques durante uma ação de sensor com o sensor funcionando', () => {
    expect(touchIgnored('drink', both)).toBe(true);
    expect(touchIgnored('saw', both)).toBe(true);
    expect(touchIgnored('shout', both)).toBe(true);
  });
  it('sem o sensor, o cartão vira botão e o toque volta a valer', () => {
    expect(touchIgnored('drink', { motion: false, mic: true })).toBe(false);
    expect(touchIgnored('shout', { motion: true, mic: false })).toBe(false);
  });
  it('nas ações de toque e sem comando, o toque sempre vale', () => {
    expect(touchIgnored('bop', both)).toBe(false);
    expect(touchIgnored('scrub', both)).toBe(false);
    expect(touchIgnored(null, both)).toBe(false);
  });
});

describe('peças trocando de lugar (Desafio)', () => {
  it('todas as peças saem do lugar, e o Bate! fixo fica', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const out = shuffleBoard(ALL_ACTIONS, ['bop'], seeded(seed));
      expect([...out].sort()).toEqual([...ALL_ACTIONS].sort());
      expect(out.indexOf('bop')).toBe(ALL_ACTIONS.indexOf('bop'));
      out.forEach((a, i) => {
        if (a !== 'bop') expect(a).not.toBe(ALL_ACTIONS[i]);
      });
    }
  });

  it('no Clássico, as 3 trocam entre si; com uma peça só, nada muda', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const out = shuffleBoard(CLASSIC_POOL, [], seeded(seed));
      expect(out.every((a, i) => a !== CLASSIC_POOL[i])).toBe(true);
    }
    expect(shuffleBoard(['bop', 'twist'], ['bop'])).toEqual(['bop', 'twist']);
  });

  it('com um sorteio que sempre devolve a mesma ordem, as peças andam uma casa', () => {
    expect(shuffleBoard(CLASSIC_POOL, [], () => 0.999)).toEqual(['twist', 'pull', 'bop']);
  });
});
