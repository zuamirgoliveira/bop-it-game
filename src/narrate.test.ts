import { describe, expect, it } from 'vitest';
import { spokenName } from './narrate';

const b = { role: null, checked: null, pressed: null, disabled: false };

describe('menus narrados', () => {
  it('o nome do botão, sem espaços sobrando', () => {
    expect(spokenName({ ...b, label: '  Clássico\n  3 peças ' })).toBe('Clássico 3 peças');
    expect(spokenName({ ...b, label: '   ' })).toBe('');
  });

  it('o estado vem depois do nome', () => {
    expect(spokenName({ ...b, label: 'Som', role: 'switch', checked: 'true' })).toBe('Som, ligado');
    expect(spokenName({ ...b, label: 'Som', role: 'switch', checked: 'false' })).toBe('Som, desligado');
    expect(spokenName({ ...b, label: 'Um toque', pressed: 'true' })).toBe('Um toque, escolhido');
    expect(spokenName({ ...b, label: 'Normais', pressed: 'false' })).toBe('Normais');
    expect(spokenName({ ...b, label: 'Começar!', disabled: true })).toBe('Começar!, indisponível');
  });
});
