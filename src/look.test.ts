import { describe, expect, it } from 'vitest';
import { reducedMotion, themeOf } from './look';

describe('tema e animações', () => {
  it('um tema desconhecido (gravado por outra versão do app) vira o padrão', () => {
    expect(themeOf({ theme: 'contraste' })).toBe('contraste');
    expect(themeOf({ theme: 'neon' as never })).toBe('padrao');
  });

  it('sem escolha, as animações seguem o Android; a escolha da pessoa vale mais', () => {
    expect(reducedMotion({ motion: null }, true)).toBe(true);
    expect(reducedMotion({ motion: null }, false)).toBe(false);
    expect(reducedMotion({ motion: 'normais' }, true)).toBe(false);
    expect(reducedMotion({ motion: 'reduzidas' }, false)).toBe(true);
  });
});
