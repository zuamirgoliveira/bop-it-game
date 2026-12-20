import { describe, expect, it } from 'vitest';
import { PRAISES, confettiAt, passedRecord, praiseFor, toRecord } from './cheer';

describe('comemorações', () => {
  it('elogia a cada 5 acertos seguidos, girando pela lista', () => {
    expect(praiseFor(0)).toBeNull();
    expect(praiseFor(4)).toBeNull();
    expect(praiseFor(5)).toBe('Boa!');
    expect(praiseFor(6)).toBeNull();
    expect(praiseFor(10)).toBe('Isso!');
    // depois do último, volta ao primeiro: nunca o mesmo duas vezes seguidas
    expect(praiseFor(5 * PRAISES.length)).toBe(PRAISES[PRAISES.length - 1]);
    expect(praiseFor(5 * (PRAISES.length + 1))).toBe('Boa!');
    for (let i = 1; i < 40; i++) expect(praiseFor(5 * i)).not.toBe(praiseFor(5 * (i + 1)));
  });

  it('confete a cada 10 pontos', () => {
    expect(confettiAt(0)).toBe(false);
    expect(confettiAt(5)).toBe(false);
    expect(confettiAt(10)).toBe(true);
    expect(confettiAt(20)).toBe(true);
    expect(confettiAt(25)).toBe(false);
  });

  it('avisa só quando o recorde está perto', () => {
    expect(toRecord(19, 23)).toBeNull();
    expect(toRecord(20, 23)).toBe(3);
    expect(toRecord(22, 23)).toBe(1);
    expect(toRecord(23, 23)).toBeNull(); // empatou: o aviso sai
    expect(toRecord(24, 23)).toBeNull();
    // recorde pequeno não vira aviso no começo da partida
    expect(toRecord(1, 4)).toBeNull();
    expect(toRecord(2, 5)).toBe(3);
  });

  it('marca o ponto que passa o recorde', () => {
    expect(passedRecord(24, 23)).toBe(true);
    expect(passedRecord(23, 23)).toBe(false);
    expect(passedRecord(25, 23)).toBe(false);
    // sem recorde anterior, o primeiro ponto não é "novo recorde"
    expect(passedRecord(1, 0)).toBe(false);
  });
});
