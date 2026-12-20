import { describe, expect, it } from 'vitest';
import {
  actionForKey,
  assignKey,
  chosenAction,
  cleanKeys,
  clearKey,
  codeOfKey,
  DEFAULT_KEYS,
  keyLabel,
  keyOf,
  keysOf,
  keysSummary,
} from './keys';

const ev = (code: string, key: string) => ({ code, key });

describe('teclas e acionadores', () => {
  it('as de sempre viram códigos, sem repetir', () => {
    expect(DEFAULT_KEYS.bop).toEqual(['Space']);
    expect(DEFAULT_KEYS.twist).toEqual(['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight']);
    expect(DEFAULT_KEYS.pull).toEqual(['KeyS', 'ArrowDown']);
    expect(codeOfKey('1')).toBe('Digit1');
    expect(codeOfKey('Enter')).toBe('Enter');
  });

  it('sem teclas escolhidas, valem as de sempre (pelo nome ou pelo código)', () => {
    expect(actionForKey({}, ev('Space', ' '))).toBe('bop');
    expect(actionForKey({}, ev('ArrowLeft', 'ArrowLeft'))).toBe('twist');
    expect(actionForKey({}, ev('KeyS', 'S'))).toBe('pull');
    // pelo nome antes do código: num teclado com outra disposição, o 'a' continua sendo Gira!
    expect(actionForKey({}, ev('KeyQ', 'a'))).toBe('twist');
    // sem código (alguns aparelhos Bluetooth), só o nome
    expect(actionForKey({}, ev('', ' '))).toBe('bop');
    expect(actionForKey({}, ev('Enter', 'Enter'))).toBeNull();
  });

  it('a tecla escolhida vale para a peça e sai da que a tinha de sempre', () => {
    const keys = { twist: 'Space', bop: 'Digit1' };
    expect(actionForKey(keys, ev('Space', ' '))).toBe('twist');
    expect(actionForKey(keys, ev('Digit1', '1'))).toBe('bop');
    expect(actionForKey(keys, ev('Numpad1', '1'))).toBe('bop'); // pelo nome também
    // o Gira! perdeu as de sempre (só o acionador conta); o Bate! também
    expect(actionForKey(keys, ev('ArrowLeft', 'ArrowLeft'))).toBeNull();
    expect(keysOf('twist', keys)).toEqual(['Space']);
    expect(keysOf('bop', keys)).toEqual(['Digit1']);
    // as outras peças continuam com as delas
    expect(actionForKey(keys, ev('KeyS', 's'))).toBe('pull');
  });

  it('a de sempre ocupada por uma escolhida some da peça antiga', () => {
    const keys = { bop: 'ArrowDown' };
    expect(keysOf('pull', keys)).toEqual(['KeyS']);
    expect(actionForKey(keys, ev('ArrowDown', 'ArrowDown'))).toBe('bop');
  });

  it('só as escolhidas contam em chosenAction', () => {
    expect(chosenAction({}, ev('Space', ' '))).toBeNull();
    expect(chosenAction({ pull: 'Enter' }, ev('Enter', 'Enter'))).toBe('pull');
  });

  it('escolher uma tecla tira ela da outra peça; limpar volta às de sempre', () => {
    let keys = assignKey({}, 'bop', 'Digit1');
    keys = assignKey(keys, 'twist', 'Digit1');
    expect(keys).toEqual({ twist: 'Digit1' });
    keys = assignKey(keys, 'twist', 'Digit2');
    expect(keys).toEqual({ twist: 'Digit2' });
    expect(clearKey(keys, 'twist')).toEqual({});
  });

  it('a tecla do evento: código físico, sem Tab, Esc nem teclas mortas', () => {
    expect(keyOf(ev('Digit1', '1'))).toBe('Digit1');
    expect(keyOf(ev('', 'Enter'))).toBe('Enter');
    expect(keyOf(ev('Tab', 'Tab'))).toBeNull();
    expect(keyOf(ev('Escape', 'Escape'))).toBeNull();
    expect(keyOf(ev('', 'Unidentified'))).toBeNull();
  });

  it('o armazenamento estragado não passa', () => {
    expect(cleanKeys(null)).toEqual({});
    expect(cleanKeys({ bop: 'Digit1', twist: 'Digit1', pull: 'Tab', nada: 'KeyX', golf: 3 })).toEqual({ bop: 'Digit1' });
  });

  it('nomes para mostrar', () => {
    expect(keyLabel('Space')).toBe('Espaço');
    expect(keyLabel('KeyA')).toBe('A');
    expect(keyLabel('Digit3')).toBe('3');
    expect(keyLabel('Numpad3')).toBe('3 (numérico)');
    expect(keyLabel('ArrowLeft')).toBe('Seta ←');
    expect(keyLabel('F5')).toBe('F5');
  });

  it('resumo do editor', () => {
    expect(keysSummary({})).toBe('As de sempre');
    expect(keysSummary({ pull: 'Digit3', bop: 'Digit1', twist: 'Space' })).toBe('Bate 1 · Gira Espaço · Puxa 3');
    expect(keysSummary({ bop: 'Digit1', twist: 'Digit2', pull: 'Digit3', selfie: 'Digit4' })).toBe('Bate 1 · Gira 2 · Puxa 3 e mais 1');
  });
});
