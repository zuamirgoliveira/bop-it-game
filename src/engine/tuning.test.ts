import { describe, expect, it } from 'vitest';
import { ACTION_CONFIG, CLASSIC_CONFIG, Game, GameEvent, KIDS_CONFIG } from './game';
import { EXTRAS, createUnlockOrder } from './actions';
import {
  NORMAL_TUNING, PRESETS, adaptSummary, applyPreset, applyTuning, presetOf, presetValues, responseSeconds, tuningOf,
  tuningSummary, unlockOrderFor,
} from './tuning';

/** Avança o jogo em passos de 25 ms até o primeiro comando ou erro (como em game.test.ts). */
function run(g: Game, from: number, to: number) {
  const ev: GameEvent[] = [];
  for (let t = from; t <= to; t += 0.025) {
    const step = g.advance(t, t + 0.1);
    ev.push(...step);
    if (step.some((e) => e.type === 'command' || e.type === 'fail')) break;
  }
  return ev;
}
const nextCommand = (g: Game, t: number) =>
  run(g, t, t + 6).find((e) => e.type === 'command') as Extract<GameEvent, { type: 'command' }>;

describe('ajustes do perfil', () => {
  it('sem ajustes, ou com dados estragados, vale o Normal', () => {
    expect(tuningOf(null)).toEqual(NORMAL_TUNING);
    expect(tuningOf({})).toEqual(NORMAL_TUNING);
    const junk = { tune: { startBpm: 'rápido', maxBpm: NaN, accel: 'turbo', earlyOk: 1, glow: null, errors: 9 } } as never;
    expect(tuningOf(junk)).toEqual(NORMAL_TUNING);
    // fora da faixa: fica no limite
    expect(tuningOf({ tune: { startBpm: 10, maxBpm: 999 } })).toMatchObject({ startBpm: 60, maxBpm: 160 });
  });

  it('reconhece a predefinição, ou diz que é personalizado', () => {
    expect(presetOf({ help: 'nenhuma' })).toBe('normal');
    expect(presetOf(presetValues('comecando'))).toBe('comecando');
    expect(presetOf(presetValues('desafio'))).toBe('desafio');
    // Começando sem o Tempo extra dele já não é o Começando
    expect(presetOf({ ...presetValues('comecando'), help: 'pouca' })).toBeNull();
    expect(presetOf({ help: 'nenhuma', tune: { glow: 'novas' } })).toBeNull();
    // o resumo parte da predefinição mais parecida
    expect(tuningSummary({ ...presetValues('comecando'), tune: { ...PRESETS.comecando.tune, startBpm: 75, glow: 'novas' } })).toBe(
      'Começando, mas começa em 75 · brilho só nas novas',
    );
    expect(tuningSummary({ help: 'pouca', tune: { startBpm: 75, accel: 'devagar', glow: 'novas' } })).toBe(
      'Normal, mas começa em 75 · acelera devagar · +1 batida · brilho só nas novas',
    );
    expect(tuningSummary({ ...presetValues('desafio'), tune: { ...PRESETS.desafio.tune, accel: 'nao' } })).toBe(
      'Desafio, mas não acelera',
    );
    expect(tuningSummary({ help: 'nenhuma', tune: { errors: 'sem-fim' } })).toBe('Normal, mas sem fim');
  });

  it('Começando: começa a 70, acelera a cada 10 acertos até 110 e a janela não encolhe', () => {
    const cfg = applyTuning(CLASSIC_CONFIG, PRESETS.comecando.tune);
    expect(cfg).toMatchObject({ startBpm: 70, maxBpm: 110, hitsPerStep: 10, windowBeats: 3 });
    expect(cfg.minWindowBeats).toBeUndefined();
    // com o Tempo extra (+2), o 1º comando dá cerca de 4,3 s (no Normal, 2,1 s)
    expect(responseSeconds(70, 'muita')).toBeCloseTo(4.29, 2);
    expect(responseSeconds(85, 'nenhuma')).toBeCloseTo(2.12, 2);
  });

  it('Desafio: começa a 100, teto de 160 e mantém o encolher da janela do Clássico', () => {
    const cfg = applyTuning(CLASSIC_CONFIG, PRESETS.desafio.tune);
    expect(cfg).toMatchObject({ startBpm: 100, maxBpm: 160, hitsPerStep: 5, minWindowBeats: 2.5 });
    expect(responseSeconds(100, 'nenhuma')).toBeCloseTo(1.8, 2);
  });

  it('"devagar" no Ação dobra os 10 acertos; "não acelera" trava na velocidade do começo', () => {
    expect(applyTuning(ACTION_CONFIG, { ...NORMAL_TUNING, accel: 'devagar' }).hitsPerStep).toBe(20);
    const fixed = applyTuning(KIDS_CONFIG, { ...NORMAL_TUNING, startBpm: 75, accel: 'nao' });
    expect(fixed.maxBpm).toBe(75);
    // teto abaixo do começo: sobe junto
    expect(applyTuning(KIDS_CONFIG, { ...NORMAL_TUNING, startBpm: 120, maxBpm: 100 }).maxBpm).toBe(120);

    const g = new Game(applyTuning(CLASSIC_CONFIG, { ...NORMAL_TUNING, accel: 'nao' }), () => 0);
    g.start(0);
    let t = 0;
    for (let i = 0; i < 20; i++) {
      const c = nextCommand(g, t);
      t = c.time + 0.2;
      expect(g.input(c.action, t).some((e) => e.type === 'speedup')).toBe(false);
    }
    expect(g.bpm).toBe(85);
    expect(g.windowBeats).toBe(3);
  });
});

describe('erro que não encerra (vidas, sem fim)', () => {
  it('Começando tem 3 vidas; Normal e Desafio acabam no 1º erro', () => {
    expect(PRESETS.comecando.tune.errors).toBe('vidas');
    expect(PRESETS.normal.tune.errors).toBe('acaba');
    expect(PRESETS.desafio.tune.errors).toBe('acaba');
  });

  it('depois do erro, a velocidade volta um degrau, nunca abaixo da do começo', () => {
    const g = new Game({ ...KIDS_CONFIG, startBpm: 85 }, () => 0);
    g.start(0);
    expect(g.slowDown()).toBe(false); // já no começo
    let t = 0;
    for (let i = 0; i < 10; i++) {
      const c = nextCommand(g, t);
      t = c.time + 0.2;
      g.input(c.action, t);
    }
    expect(g.bpm).toBe(95);
    expect(g.slowDown()).toBe(true);
    expect(g.bpm).toBe(90);
  });

  it('o jogo segue depois do erro: handoff, contagem de novo e o placar mantido', () => {
    const g = new Game(KIDS_CONFIG, () => 0);
    g.start(0);
    const c = nextCommand(g, 0);
    g.input(c.action, c.time + 0.2);
    const c2 = nextCommand(g, c.time + 0.2);
    expect(g.input('bop', c2.time + 0.2)[0]).toMatchObject({ type: 'fail', reason: 'wrong' });
    g.handoff();
    g.resume(c2.time + 2);
    const ev = run(g, c2.time + 2, c2.time + 8);
    expect(ev.filter((e) => e.type === 'beat' && e.countin)).toHaveLength(4);
    const c3 = ev.find((e) => e.type === 'command') as Extract<GameEvent, { type: 'command' }>;
    expect(g.input(c3.action, c3.time + 0.2)[0]).toMatchObject({ type: 'hit' });
    expect(g.score).toBe(2);
  });
});

describe('peças e gestos (adaptações)', () => {
  it('não mudam com a predefinição, nem a tiram do lugar', () => {
    const ana = { help: 'nenhuma' as const, tune: { oneTap: true, touchOnly: true, off: ['saw' as const], fixedOrder: true } };
    // Normal com adaptações continua sendo o Normal
    expect(presetOf(ana)).toBe('normal');
    const comecando = applyPreset(ana, 'comecando');
    expect(comecando.tune).toMatchObject({ startBpm: 70, errors: 'vidas', oneTap: true, touchOnly: true, off: ['saw'], fixedOrder: true });
    expect(presetOf(comecando)).toBe('comecando');
  });

  it('só peças extras podem ser desligadas; lixo do armazenamento some', () => {
    expect(tuningOf({ tune: { off: ['bop', 'saw', 'xyz', 'shout'] as never } }).off).toEqual(['shout', 'saw']);
    expect(tuningOf({ tune: { off: 'saw' as never } }).off).toEqual([]);
  });

  it('ordem de liberação: sorteada ou fixa, sempre sem as desligadas', () => {
    const off = ['pop', 'saw'] as const;
    const fixed = unlockOrderFor({ ...NORMAL_TUNING, fixedOrder: true, off: [...off] }, createUnlockOrder);
    expect(fixed).toEqual(EXTRAS.filter((a) => !off.includes(a as never)));
    const random = unlockOrderFor({ ...NORMAL_TUNING, off: [...off] }, createUnlockOrder);
    expect(random).toHaveLength(EXTRAS.length - 2);
    expect(random).not.toContain('pop');
    expect(random).not.toContain('saw');
  });

  it('resumo para o editor', () => {
    expect(adaptSummary({})).toBe('gestos normais · mexe o tablet · todas as peças');
    expect(adaptSummary({ tune: { oneTap: true, touchOnly: true, off: ['saw', 'pop'], fixedOrder: true } })).toBe(
      'um toque · sem mexer o tablet · 10 de 12 peças extras · ordem fixa',
    );
    expect(adaptSummary({ tune: { keys: { bop: 'Digit1' } } })).toBe('gestos normais · mexe o tablet · todas as peças · teclas próprias');
    expect(adaptSummary({ tune: { blind: true, oneTap: true } })).toBe('sem olhar · mexe o tablet · todas as peças');
  });

  it('as teclas escolhidas ficam com a predefinição; as estragadas somem', () => {
    const keys = { bop: 'Digit1', twist: 'Digit2' };
    expect(applyPreset({ tune: { keys } }, 'desafio').tune.keys).toEqual(keys);
    expect(applyPreset({ tune: { blind: true } }, 'desafio').tune.blind).toBe(true);
    // repetida: fica com a primeira peça do catálogo (Bate!, Gira!, Puxa!…)
    expect(tuningOf({ tune: { keys: { bop: 'Tab', pull: 'Digit3', twist: 'Digit3' } as never } }).keys).toEqual({ twist: 'Digit3' });
  });
});

describe('toque antes da hora', () => {
  it('com a ajuda, não conta: nem erro, nem acerto', () => {
    const g = new Game(KIDS_CONFIG, () => 0);
    g.setIgnoreEarly(true);
    g.start(0);
    const c = nextCommand(g, 0);
    expect(g.input('bop', c.time + 0.2)[0]).toMatchObject({ type: 'hit' });
    // o próximo comando ainda não soou: tocar não faz nada
    expect(g.input('twist', c.time + 0.25)).toEqual([]);
    expect(g.input('pull', c.time + 0.3)).toEqual([]);
    expect(g.status).toBe('playing');
    // e o comando seguinte vale normalmente
    const c2 = nextCommand(g, c.time + 0.3);
    expect(g.input(c2.action, c2.time + 0.2)[0]).toMatchObject({ type: 'hit' });
    expect(g.score).toBe(2);
  });

  it('peça errada com o comando no ar continua sendo erro', () => {
    const g = new Game(KIDS_CONFIG, () => 0);
    g.setIgnoreEarly(true);
    g.start(0);
    const c = nextCommand(g, 0);
    expect(g.input('pull', c.time + 0.2)[0]).toMatchObject({ type: 'fail', reason: 'wrong' });
  });
});

describe('barra de prazo', () => {
  it('desligada no Começando; ligada no Normal, no Desafio e para quem não tem perfil', () => {
    expect(PRESETS.comecando.tune.timeBar).toBe(false);
    expect(PRESETS.normal.tune.timeBar).toBe(true);
    expect(PRESETS.desafio.tune.timeBar).toBe(true);
    expect(tuningOf(null).timeBar).toBe(true);
    expect(tuningOf({ tune: { timeBar: 'sim' } } as never).timeBar).toBe(true);
  });

  it('faz parte da predefinição: ligar no Começando o torna personalizado', () => {
    const comBarra = { ...presetValues('comecando'), tune: { ...PRESETS.comecando.tune, timeBar: true } };
    expect(presetOf(comBarra)).toBeNull();
    expect(tuningSummary(comBarra)).toBe('Começando, mas com barra de tempo');
    expect(tuningSummary({ help: 'nenhuma', tune: { timeBar: false } })).toBe('Normal, mas sem barra de tempo');
    // trocar de predefinição troca a barra junto
    expect(applyPreset(comBarra, 'comecando').tune.timeBar).toBe(false);
  });
});

describe('peças trocando de lugar', () => {
  it('só no Desafio; quem não tem perfil joga com as peças paradas', () => {
    expect(PRESETS.comecando.tune.shuffle).toBe(false);
    expect(PRESETS.normal.tune.shuffle).toBe(false);
    expect(PRESETS.desafio.tune.shuffle).toBe(true);
    expect(tuningOf(null).shuffle).toBe(false);
    expect(applyPreset({}, 'desafio').tune.shuffle).toBe(true);
    expect(applyPreset(presetValues('desafio'), 'normal').tune.shuffle).toBe(false);
  });

  it('perfil gravado no Desafio antes do ajuste existir continua no Desafio', () => {
    const { shuffle: _, ...antigo } = PRESETS.desafio.tune;
    const p = { help: PRESETS.desafio.help, tune: antigo };
    expect(tuningOf(p).shuffle).toBe(true);
    expect(presetOf(p)).toBe('desafio');
    // quem gravou "não trocar" depois continua sem a troca (e é personalizado)
    const sem = { help: 'nenhuma' as const, tune: { ...PRESETS.desafio.tune, shuffle: false } };
    expect(tuningOf(sem).shuffle).toBe(false);
    expect(tuningSummary(sem)).toBe('Desafio, mas peças não trocam de lugar');
    // um perfil antigo de outra predefinição não ganha a troca
    const { shuffle: __, ...normal } = PRESETS.normal.tune;
    expect(tuningOf({ tune: normal }).shuffle).toBe(false);
  });
});
