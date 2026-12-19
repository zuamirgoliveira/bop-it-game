import { describe, expect, it } from 'vitest';
import { LEVEL_GAIN, VOICE_RATE, soundMix } from './audio';

describe('mistura do som (configurações)', () => {
  it('sem nada gravado, é o som de sempre', () => {
    expect(soundMix({})).toEqual({ music: 3, voice: 3, sfx: 3, soft: false, voiceRate: 'rapida' });
    // o nível alto é o volume de antes dos volumes separados; a voz rápida, a de sempre
    expect(LEVEL_GAIN[3]).toBe(1);
    expect(VOICE_RATE.rapida).toBe(1.4);
  });

  it('valor estranho vira o de sempre, e a voz nunca fica muda', () => {
    const lixo = { music: 7, voice: 0, sfx: -1, soft: 'sim', voiceRate: 'turbo' } as unknown as Parameters<typeof soundMix>[0];
    expect(soundMix(lixo)).toEqual({ music: 3, voice: 1, sfx: 0, soft: false, voiceRate: 'rapida' });
    expect(soundMix({ music: 2.5 as never }).music).toBe(3);
  });

  it('o tema Calmo deixa o som suave, sem apagar a escolha gravada', () => {
    expect(soundMix({ theme: 'calmo' }).soft).toBe(true);
    expect(soundMix({ theme: 'calmo', soft: false }).soft).toBe(true);
    expect(soundMix({ theme: 'contraste', soft: false }).soft).toBe(false);
  });

  it('guarda o que a pessoa escolheu', () => {
    expect(soundMix({ music: 0, voice: 2, sfx: 1, soft: true, voiceRate: 'devagar' })).toEqual({
      music: 0, voice: 2, sfx: 1, soft: true, voiceRate: 'devagar',
    });
  });
});
