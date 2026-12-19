import { describe, expect, it } from 'vitest';
import { ACTION_CONFIG, CLASSIC_CONFIG, Game, GameEvent, KIDS_CONFIG } from './game';
import { NORMAL_TUNING, PRESETS, applyTuning, presetOf, presetValues, responseSeconds, tuningOf, tuningSummary } from './tuning';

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
    const junk = { tune: { startBpm: 'rápido', maxBpm: NaN, accel: 'turbo', earlyOk: 1, glow: null } } as never;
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
