import { describe, expect, it } from 'vitest';
import { isCalm, reducedMotion, themeOf, tint } from './look';

describe('tema e animações', () => {
  it('um tema desconhecido (gravado por outra versão do app) vira o padrão', () => {
    expect(themeOf({ theme: 'contraste' })).toBe('contraste');
    expect(themeOf({ theme: 'neon' as never })).toBe('padrao');
  });

  it('sem escolha, as animações seguem o Android; a escolha da pessoa vale mais', () => {
    expect(reducedMotion({ motion: null, theme: 'padrao' }, true)).toBe(true);
    expect(reducedMotion({ motion: null, theme: 'padrao' }, false)).toBe(false);
    expect(reducedMotion({ motion: 'normais', theme: 'padrao' }, true)).toBe(false);
    expect(reducedMotion({ motion: 'reduzidas', theme: 'contraste' }, false)).toBe(true);
  });

  it('a cor do perfil passa pelo fator do tema (1 fora do Calmo: a cor escolhida)', () => {
    expect(tint('#e71d36')).toBe('oklch(from #e71d36 l calc(c * var(--pc-k, 1)) h)');
  });

  it('o tema Calmo reduz as animações, mesmo com "Normais" gravado', () => {
    expect(isCalm({ theme: 'calmo' })).toBe(true);
    expect(isCalm({ theme: 'contraste' })).toBe(false);
    expect(reducedMotion({ motion: 'normais', theme: 'calmo' }, false)).toBe(true);
    expect(reducedMotion({ motion: null, theme: 'calmo' }, false)).toBe(true);
  });
});
