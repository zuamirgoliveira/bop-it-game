import { describe, expect, it } from 'vitest';
import { isFirstOpen } from './storage';

/** Armazenamento de mentira: só as chaves importam. */
const kv = (...keys: string[]) => ({ length: keys.length, key: (i: number) => keys[i] ?? null });

describe('primeira abertura (boas-vindas)', () => {
  it('nada do jogo guardado: é a primeira abertura', () => {
    expect(isFirstOpen(kv())).toBe(true);
    // chaves de outros sites ou bibliotecas não contam
    expect(isFirstOpen(kv('outra.coisa'))).toBe(true);
  });

  it('quem já jogava (qualquer chave bopit.*) não vê as boas-vindas', () => {
    expect(isFirstOpen(kv('bopit.best'))).toBe(false);
    expect(isFirstOpen(kv('outra.coisa', 'bopit.profiles'))).toBe(false);
    expect(isFirstOpen(kv('bopit.welcomed'))).toBe(false);
  });

  it('sem armazenamento, vai direto ao menu', () => {
    expect(isFirstOpen(null)).toBe(false);
    const quebrado = {
      get length(): number {
        throw new Error('bloqueado');
      },
      key: () => null,
    };
    expect(isFirstOpen(quebrado)).toBe(false);
  });
});
