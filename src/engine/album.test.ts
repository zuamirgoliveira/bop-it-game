import { describe, expect, it } from 'vitest';
import type { KV } from './players';
import { ALL_ACTIONS } from './actions';
import { addLearned, addStar, saveProfiles } from './players';
import { STICKERS, award, hitStickers, loadStickers, passStickers, speedStickers } from './album';

/** localStorage de mentira, em memória. */
function memory(init: Record<string, string> = {}): KV {
  const data = new Map(Object.entries(init));
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

const plain = { streak: 1, record: false, unlocked: false, allUnlocked: false, learned: 1 };

describe('figurinhas que vêm de um acerto', () => {
  it('todo acerto vale o "Primeiro acerto"', () => {
    expect(hitStickers(plain)).toEqual(['primeiro']);
  });

  it('10 e 25 seguidos', () => {
    expect(hitStickers({ ...plain, streak: 9 })).not.toContain('seguidos10');
    expect(hitStickers({ ...plain, streak: 10 })).toContain('seguidos10');
    expect(hitStickers({ ...plain, streak: 25 })).toEqual(expect.arrayContaining(['seguidos10', 'seguidos25']));
  });

  it('recorde, peça liberada, todas liberadas e as 15 peças', () => {
    expect(hitStickers({ ...plain, record: true })).toContain('recorde');
    expect(hitStickers({ ...plain, unlocked: true })).toContain('pecaNova');
    expect(hitStickers({ ...plain, unlocked: true, allUnlocked: true })).toContain('todasPecas');
    expect(hitStickers({ ...plain, learned: 14 })).not.toContain('sabeTodas');
    expect(hitStickers({ ...plain, learned: 15 })).toContain('sabeTodas');
  });

  it('velocidade 5', () => {
    expect(speedStickers(4)).toEqual([]);
    expect(speedStickers(5)).toEqual(['velocidade5']);
  });
});

describe('fim do Passa!', () => {
  it('com 4 pessoas, todas ganham a "Turma de 4"; quem venceu, o "Campeão"', () => {
    expect(passStickers(['a', 'b', 'c', 'd'], 'c')).toEqual([
      ['a', 'turma'], ['b', 'turma'], ['c', 'turma'], ['d', 'turma'], ['c', 'campeao'],
    ]);
  });

  it('com menos de 4, só o "Campeão"', () => {
    expect(passStickers(['a', 'b', 'c'], 'a')).toEqual([['a', 'campeao']]);
  });
});

describe('álbum guardado', () => {
  it('cola só as novas e devolve só elas, na ordem do álbum', () => {
    const kv = memory();
    expect(award('', ['seguidos10', 'primeiro'], kv)).toEqual(['primeiro', 'seguidos10']);
    expect(award('', ['primeiro', 'recorde'], kv)).toEqual(['recorde']);
    expect(loadStickers('', kv)).toEqual(['primeiro', 'seguidos10', 'recorde']);
  });

  it('cada perfil tem o seu álbum, e quem joga sem perfil, o dele', () => {
    const kv = memory();
    saveProfiles([{ id: 'ana', name: 'Ana', avatar: '🐼', color: '#e71d36', help: 'nenhuma', best: {} }], kv);
    award('ana', ['campeao'], kv);
    award('', ['primeiro'], kv);
    expect(loadStickers('ana', kv)).toEqual(['campeao']);
    expect(loadStickers('', kv)).toEqual(['primeiro']);
  });

  it('a 1ª estrela e a 15ª peça, gravadas antes da figurinha, ainda vêm como novas (não são "de antes")', () => {
    const kv = memory();
    addStar('', 'bop', kv);
    expect(award('', ['estrela'], kv)).toEqual(['estrela']);
    for (const a of ALL_ACTIONS) addLearned('', a, kv);
    expect(award('', ['sabeTodas'], kv)).toEqual(['sabeTodas']);
    expect(award('', ['estrela', 'sabeTodas'], kv)).toEqual([]);
  });

  it('ignora lixo e figurinhas que não existem mais', () => {
    const kv = memory({ 'bopit.stickers': JSON.stringify(['primeiro', 'velha', 3, 'primeiro']) });
    expect(loadStickers('', kv)).toEqual(['primeiro']);
  });

  it('as 12 figurinhas têm nome e como ganhar, sem repetir', () => {
    expect(new Set(STICKERS.map((s) => s.id)).size).toBe(STICKERS.length);
    for (const s of STICKERS) expect(s.name && s.how).toBeTruthy();
  });
});
