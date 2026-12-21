import { beforeEach, describe, expect, it, vi } from 'vitest';

const voices = vi.hoisted(() => ({ clearVoices: vi.fn(async () => {}), forgetName: vi.fn(async (_id: string) => {}) }));
vi.mock('./voices', () => voices);

import type { KV, Profile } from './players';
import { getActiveId, loadBests, loadLearned, loadProfiles, loadRoster, loadStars } from './players';
import { loadStickers } from './album';
import { loadStats, recordHit } from './stats';
import { wipe, wipeProfiles, wipeScores } from './wipe';

/** localStorage de mentira, em memória. */
function memory(init: Record<string, string> = {}): KV & { data: Map<string, string> } {
  const data = new Map(Object.entries(init));
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

const perfil = (id: string, extra: Partial<Profile> = {}): Profile => ({
  id, name: id, avatar: '🐼', color: '#e71d36', help: 'nenhuma', best: { vox: 23, acao: 41 },
  learned: ['bop', 'twist'], stars: ['bop'], stickers: ['primeiro', 'recorde'], tune: { preset: 'desafio' } as Profile['tune'],
  ...extra,
});

/** Uma conta com tudo: dois perfis, quem joga sem perfil, recordes do grupo, relatório e a escalação. */
function conta() {
  const kv = memory({
    'bopit.profiles': JSON.stringify([perfil('ana'), perfil('bia')]),
    'bopit.profile': 'ana',
    'bopit.passRoster': JSON.stringify(['ana', 'bia']),
    'bopit.players': JSON.stringify([{ id: 'velho', name: 'Velho', avatar: '🐶', color: '#3a86ff', help: 'muita' }]),
    'bopit.best': JSON.stringify({ vox: 9, passa: 90 }),
    'bopit.learned': JSON.stringify(['bop']),
    'bopit.stars': JSON.stringify(['bop']),
    'bopit.stickers': JSON.stringify(['primeiro']),
    'bopit.settings': JSON.stringify({ theme: 'claro' }),
  });
  recordHit('ana', 'bop', 0.4, kv);
  recordHit('', 'bop', 0.5, kv);
  return kv;
}

beforeEach(() => vi.clearAllMocks());

describe('apagar os perfis', () => {
  it('some a lista, o perfil ativo e a escalação; os jogadores antigos do Passa! não voltam', () => {
    const kv = conta();
    expect(wipeProfiles(kv)).toEqual(['ana', 'bia']);
    expect(loadProfiles(kv)).toEqual([]);
    expect(getActiveId(kv)).toBe('');
    expect(loadRoster(kv)).toEqual([]);
    // mesmo relido: a lista vazia não refaz os perfis a partir de bopit.players
    expect(loadProfiles(kv)).toEqual([]);
  });

  it('o relatório de cada perfil vai junto; quem joga sem perfil e o grupo ficam', () => {
    const kv = conta();
    wipeProfiles(kv);
    expect(Object.keys(loadStats(kv))).toEqual(['']);
    expect(loadBests('', kv)).toEqual({ vox: 9, passa: 90 });
    // a estrela de quem joga sem perfil continua provando a figurinha dela
    expect(loadStickers('', kv)).toEqual(['primeiro', 'estrela']);
    expect(kv.data.get('bopit.settings')).toBe(JSON.stringify({ theme: 'claro' }));
  });
});

describe('apagar a pontuação', () => {
  it('zera recordes, figurinhas, estrelas e peças aprendidas de todos; os perfis e os ajustes ficam', () => {
    const kv = conta();
    wipeScores(kv);
    const [ana] = loadProfiles(kv);
    expect(loadProfiles(kv).map((p) => p.id)).toEqual(['ana', 'bia']);
    expect(ana).toMatchObject({ name: 'ana', tune: { preset: 'desafio' }, best: {}, stickers: [], stars: [], learned: [] });
    expect(getActiveId(kv)).toBe('ana');
    for (const id of ['ana', '']) {
      expect(loadBests(id, kv)).toEqual({});
      expect(loadLearned(id, kv)).toEqual([]);
      expect(loadStars(id, kv)).toEqual([]);
    }
    expect(loadStats(kv)).toEqual({});
  });

  it('o álbum fica vazio: nada do que sobrou prova figurinha de antes', () => {
    const kv = conta();
    wipeScores(kv);
    expect(loadStickers('ana', kv)).toEqual([]);
    expect(loadStickers('', kv)).toEqual([]);
  });
});

describe('escolhas combinadas', () => {
  it('só os perfis: os nomes gravados deles saem, as outras vozes ficam', async () => {
    const kv = conta();
    await wipe(['perfis'], kv);
    expect(voices.forgetName.mock.calls.map(([id]) => id)).toEqual(['ana', 'bia']);
    expect(voices.clearVoices).not.toHaveBeenCalled();
    expect(loadBests('', kv)).toEqual({ vox: 9, passa: 90 });
  });

  it('só as vozes: perfis e pontuação ficam', async () => {
    const kv = conta();
    await wipe(['vozes'], kv);
    expect(voices.clearVoices).toHaveBeenCalledOnce();
    expect(loadProfiles(kv)).toHaveLength(2);
    expect(loadBests('ana', kv)).toEqual({ vox: 23, acao: 41 });
  });

  it('só a pontuação: nada de vozes nem de perfis', async () => {
    const kv = conta();
    await wipe(['pontuacao'], kv);
    expect(voices.clearVoices).not.toHaveBeenCalled();
    expect(voices.forgetName).not.toHaveBeenCalled();
    expect(loadProfiles(kv)).toHaveLength(2);
    expect(loadStickers('ana', kv)).toEqual([]);
  });

  it('as três: tudo zerado, menos as configurações do aparelho', async () => {
    const kv = conta();
    await wipe(['vozes', 'perfis', 'pontuacao'], kv);
    expect(voices.clearVoices).toHaveBeenCalledOnce();
    expect(voices.forgetName).not.toHaveBeenCalled(); // as vozes já levam os nomes
    expect(loadProfiles(kv)).toEqual([]);
    expect(loadBests('', kv)).toEqual({});
    expect(loadStickers('', kv)).toEqual([]);
    expect(loadStats(kv)).toEqual({});
    expect(kv.data.get('bopit.settings')).toBe(JSON.stringify({ theme: 'claro' }));
  });

  it('sem armazenamento (navegador sem localStorage), não quebra', async () => {
    await expect(wipe(['vozes', 'perfis', 'pontuacao'], null)).resolves.toBeUndefined();
  });
});
