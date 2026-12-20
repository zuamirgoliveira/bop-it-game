import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AVATARS, COLORS, KV, Player, activeProfile, addLearned, addStar, deleteProfile, getActiveId, loadLearned,
  loadProfiles, loadRoster, loadStars, newProfile, saveRoster, setActiveId, upsertProfiles,
} from './players';
import { getBest, setBest } from './storage';

/** localStorage de mentira, em memória. */
function memory(init: Record<string, unknown> = {}): KV & { data: Map<string, string> } {
  const data = new Map(Object.entries(init).map(([k, v]) => [k, JSON.stringify(v)]));
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

const ana: Player = { id: 'a', name: 'Ana', avatar: '🦁', color: '#ff9f1c', help: 'muita' };
const bia: Player = { id: 'b', name: 'Bia', avatar: '🐸', color: '#2ec4b6', help: 'nenhuma' };

describe('perfis', () => {
  it('na primeira vez, os jogadores do Passa! viram perfis e a escalação é mantida', () => {
    const kv = memory({ 'bopit.players': [ana, bia] });
    const list = loadProfiles(kv);
    expect(list.map((p) => p.name)).toEqual(['Ana', 'Bia']);
    expect(list[0].best).toEqual({});
    expect(loadRoster(kv).map((p) => p.id)).toEqual(['a', 'b']);
    // a migração só acontece uma vez
    upsertProfiles([{ ...ana, name: 'Ana Clara' }], kv);
    expect(loadProfiles(kv)[0].name).toBe('Ana Clara');
  });

  it('sem dados antigos, começa sem perfis (e sem perfil ativo)', () => {
    const kv = memory();
    expect(loadProfiles(kv)).toEqual([]);
    expect(getActiveId(kv)).toBe('');
    expect(activeProfile(kv)).toBeNull();
  });

  it('perfil novo não repete bicho, cor nem nome de quem já existe', () => {
    const p = newProfile([ana, bia, { ...bia, id: 'c', name: 'Jogador 1' }]);
    expect(p.avatar).toBe(AVATARS[2]);
    expect(p.color).toBe(COLORS[2]);
    expect(p.name).toBe('Jogador 2');
    expect(newProfile([]).id).not.toBe(newProfile([]).id);
  });

  it('editar um perfil mantém os recordes e grava os ajustes', () => {
    const kv = memory({ 'bopit.profiles': [{ ...ana, best: { vox: 12 } }] });
    upsertProfiles([{ ...ana, avatar: '🐼', tune: { startBpm: 70, earlyOk: true } }, bia], kv);
    const list = loadProfiles(kv);
    expect(list[0]).toMatchObject({ avatar: '🐼', best: { vox: 12 }, tune: { startBpm: 70, earlyOk: true } });
    expect(list[1]).toMatchObject({ name: 'Bia', best: {} });
  });

  it('apagar o perfil ativo volta para "sem perfil" e o tira do Passa!', () => {
    const kv = memory();
    upsertProfiles([ana, bia], kv);
    saveRoster(['a', 'b'], kv);
    setActiveId('a', kv);
    deleteProfile('a', kv);
    expect(loadProfiles(kv).map((p) => p.id)).toEqual(['b']);
    expect(getActiveId(kv)).toBe('');
    expect(loadRoster(kv).map((p) => p.id)).toEqual(['b']);
  });
});

describe('recordes por perfil', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('modos solo: o recorde é do perfil ativo; sem perfil, vale o geral', () => {
    const kv = memory({ 'bopit.best': { vox: 7, passa: 30 } });
    vi.stubGlobal('localStorage', kv);
    upsertProfiles([ana, bia]);
    expect(getBest('vox')).toBe(7); // sem perfil: o recorde de antes dos perfis
    setActiveId('a');
    expect(getBest('vox')).toBe(0);
    setBest('vox', 15);
    expect(getBest('vox')).toBe(15);
    setActiveId('b');
    expect(getBest('vox')).toBe(0);
    setActiveId('');
    expect(getBest('vox')).toBe(7);
  });

  it('Passa!: o recorde é do grupo, com ou sem perfil ativo', () => {
    const kv = memory({ 'bopit.best': { passa: 30 } });
    vi.stubGlobal('localStorage', kv);
    upsertProfiles([ana]);
    setActiveId('a');
    expect(getBest('passa')).toBe(30);
    setBest('passa', 40);
    setActiveId('');
    expect(getBest('passa')).toBe(40);
  });

  it('Revezamento: o recorde também é do grupo, separado do Passa!', () => {
    const kv = memory({ 'bopit.best': { passa: 30 } });
    vi.stubGlobal('localStorage', kv);
    upsertProfiles([ana]);
    setActiveId('a');
    expect(getBest('revez')).toBe(0);
    setBest('revez', 25);
    setActiveId('');
    expect(getBest('revez')).toBe(25);
    expect(getBest('passa')).toBe(30);
  });
});

describe('peças que a pessoa já sabe', () => {
  it('ficam no perfil; sem perfil, num registro próprio', () => {
    const kv = memory({ 'bopit.profiles': [{ ...ana, best: {} }, { ...bia, best: {} }] });
    expect(loadLearned('a', kv)).toEqual([]);
    addLearned('a', 'twist', kv);
    addLearned('a', 'twist', kv); // a segunda vez não repete
    addLearned('', 'bop', kv);
    expect(loadLearned('a', kv)).toEqual(['twist']);
    expect(loadLearned('b', kv)).toEqual([]);
    expect(loadLearned('', kv)).toEqual(['bop']);
    // editar o perfil não perde o que ele já sabe
    upsertProfiles([{ ...ana, name: 'Ana Clara' }], kv);
    expect(loadLearned('a', kv)).toEqual(['twist']);
  });

  it('dado estragado ou peça que não existe mais é ignorado', () => {
    const kv = memory({
      'bopit.profiles': [{ ...ana, best: {}, learned: ['pull', 'comb', 7] }],
      'bopit.learned': 'tudo',
    });
    expect(loadLearned('a', kv)).toEqual(['pull']);
    expect(loadLearned('', kv)).toEqual([]);
    expect(loadLearned('ninguém', kv)).toEqual([]);
  });

  it('as estrelas do Aprender são outra lista, também por perfil', () => {
    const kv = memory({ 'bopit.profiles': [{ ...ana, best: {} }] });
    addStar('a', 'bop', kv);
    addStar('a', 'bop', kv);
    addStar('', 'pull', kv);
    expect(loadStars('a', kv)).toEqual(['bop']);
    expect(loadStars('', kv)).toEqual(['pull']);
    expect(loadLearned('a', kv)).toEqual([]); // estrela não é a mesma coisa que ter acertado no jogo
  });
});
