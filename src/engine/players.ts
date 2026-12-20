/**
 * Jogadores e perfis. Um perfil é um jogador salvo (nome, bicho, cor, tempo extra) com
 * recordes próprios: vale para todos os modos, e o Passa! escolhe entre os perfis.
 * Tudo fica no localStorage, sempre dentro de try/catch.
 */

import { ALL_ACTIONS, type Action } from './actions';
import type { Tuning } from './tuning';

/** Tempo extra (no código, "ajuda"; no documento, handicap): prazo a mais em todos os comandos da vez do jogador. */
export type Help = 'nenhuma' | 'pouca' | 'muita';

export interface Player {
  id: string;
  name: string;
  /** Cor do jogador na tela. */
  color: string;
  /** Emoji. */
  avatar: string;
  help: Help;
  /** "Como <nome> joga" (tuning.ts). Ausente = Normal; leia sempre com `tuningOf`. */
  tune?: Partial<Tuning>;
}

/** Perfil salvo: um jogador com recordes próprios. */
export interface Profile extends Player {
  /** Recorde por modo solo ("vox", "acao", "beat"). O do Passa! é do grupo, não do perfil. */
  best: Record<string, number>;
  /** Peças que a pessoa já acertou alguma vez (na partida ou no Aprender). Leia com `loadLearned`. */
  learned?: Action[];
  /** Lições do Aprender com ⭐ (3 acertos na lição). Leia com `loadStars`. */
  stars?: Action[];
  /** Figurinhas do álbum (album.ts). Leia com `loadStickers`. */
  stickers?: string[];
}

export const AVATARS = ['🦁', '🐸', '🐼', '🦊', '🐯', '🐵', '🐰', '🐶', '🐱', '🐨', '🐷', '🐮', '🐙', '🦄', '🐧', '🐻'];
/** Cores claras o bastante para a tinta escura do chip da vez (≥ 3:1). */
export const COLORS = ['#ff9f1c', '#2ec4b6', '#e71d36', '#9b5de5', '#3a86ff', '#8ac926', '#ff6fb5', '#4cc9f0'];
/** Nome de cada cor, para o leitor de tela. */
export const COLOR_NAMES: Record<string, string> = {
  '#ff9f1c': 'laranja',
  '#2ec4b6': 'verde-água',
  '#e71d36': 'vermelho',
  '#9b5de5': 'roxo',
  '#3a86ff': 'azul',
  '#8ac926': 'verde',
  '#ff6fb5': 'rosa',
  '#4cc9f0': 'azul-claro',
};
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;
export const NAME_MAX = 12;

/** Rótulos de "Tempo extra". Sem ⚡ no "Nenhum", para não confundir com o modo Ação. */
export const HELP: Record<Help, { label: string; icon: string; extraBeats: number }> = {
  nenhuma: { label: 'Nenhum', icon: '', extraBeats: 0 },
  pouca: { label: 'Um pouco', icon: 'coelho', extraBeats: 1 },
  muita: { label: 'Bastante', icon: 'tartaruga', extraBeats: 2 },
};
/** Ordem na tela, igual em todo lugar: do mais tempo para o nenhum. */
export const HELP_ORDER: Help[] = ['muita', 'pouca', 'nenhuma'];

// ---------- armazenamento ----------

/** Chave-valor: o localStorage (nos testes, um mapa em memória). */
export interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
const ls = (): KV | null => (typeof localStorage === 'undefined' ? null : localStorage);

function readJSON<T>(kv: KV | null, key: string): T | null {
  try {
    const v = kv?.getItem(key);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null; // armazenamento indisponível ou corrompido
  }
}
function writeJSON(kv: KV | null, key: string, v: unknown) {
  try {
    kv?.setItem(key, JSON.stringify(v));
  } catch {
    /* armazenamento indisponível */
  }
}

const PROFILES = 'bopit.profiles';
const ACTIVE = 'bopit.profile';
/** Listas de peças de quem joga sem perfil: já acertadas, e com ⭐ no Aprender. */
const GUEST_LIST = { learned: 'bopit.learned', stars: 'bopit.stars' } as const;
type ActionList = keyof typeof GUEST_LIST;
/** Figurinhas do álbum de quem joga sem perfil. */
const GUEST_STICKERS = 'bopit.stickers';
const ROSTER = 'bopit.passRoster';
/** Antes dos perfis: os últimos jogadores do Passa!. Viram perfis na primeira leitura. */
const LEGACY_PLAYERS = 'bopit.players';

const isPlayer = (p: unknown): p is Player =>
  !!p && typeof (p as Player).id === 'string' && typeof (p as Player).name === 'string';

/** Todos os perfis salvos. Na primeira vez, os jogadores do Passa! viram perfis (ninguém se perde). */
export function loadProfiles(kv = ls()): Profile[] {
  const saved = readJSON<Profile[]>(kv, PROFILES);
  if (Array.isArray(saved)) return saved.filter(isPlayer).map((p) => ({ ...p, best: p.best ?? {} }));
  const legacy = readJSON<Player[]>(kv, LEGACY_PLAYERS);
  const migrated: Profile[] = Array.isArray(legacy) ? legacy.filter(isPlayer).map((p) => ({ ...p, best: {} })) : [];
  writeJSON(kv, PROFILES, migrated);
  if (migrated.length) writeJSON(kv, ROSTER, migrated.map((p) => p.id));
  return migrated;
}

export const saveProfiles = (list: Profile[], kv = ls()) => writeJSON(kv, PROFILES, list);

/** Perfil ativo nos modos solo ('' = sem perfil). */
export function getActiveId(kv = ls()): string {
  try {
    return kv?.getItem(ACTIVE) ?? '';
  } catch {
    return '';
  }
}
export function setActiveId(id: string, kv = ls()) {
  try {
    kv?.setItem(ACTIVE, id);
  } catch {
    /* armazenamento indisponível */
  }
}
export function activeProfile(kv = ls()): Profile | null {
  const id = getActiveId(kv);
  return (id && loadProfiles(kv).find((p) => p.id === id)) || null;
}

/** Perfil novo (ainda não salvo), com bicho, cor e nome que ninguém em `taken` usa, se houver. */
export function newProfile(taken: Player[]): Profile {
  const avatar = AVATARS.find((a) => !taken.some((p) => p.avatar === a)) ?? AVATARS[taken.length % AVATARS.length];
  const color = COLORS.find((c) => !taken.some((p) => p.color === c)) ?? COLORS[taken.length % COLORS.length];
  let n = 1;
  while (taken.some((p) => p.name === `Jogador ${n}`)) n++;
  const id = `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  return { id, name: `Jogador ${n}`, avatar, color, help: 'nenhuma', best: {} };
}

/** Salva jogadores como perfis: atualiza os que existem (mantendo os recordes) e cria os novos. */
export function upsertProfiles(players: Player[], kv = ls()): Profile[] {
  const list = loadProfiles(kv);
  for (const { id, name, avatar, color, help, tune } of players) {
    const i = list.findIndex((x) => x.id === id);
    if (i >= 0) list[i] = { ...list[i], name, avatar, color, help, tune };
    else list.push({ id, name, avatar, color, help, tune, best: {} });
  }
  saveProfiles(list, kv);
  return list;
}

/** Apaga um perfil (e o tira do Passa! e do perfil ativo). */
export function deleteProfile(id: string, kv = ls()) {
  saveProfiles(loadProfiles(kv).filter((p) => p.id !== id), kv);
  if (getActiveId(kv) === id) setActiveId('', kv);
  saveRoster(rosterIds(kv).filter((x) => x !== id), kv);
}

export function setProfileBest(id: string, mode: string, score: number, kv = ls()) {
  saveProfiles(loadProfiles(kv).map((p) => (p.id === id ? { ...p, best: { ...p.best, [mode]: score } } : p)), kv);
}

const validActions = (v: unknown): Action[] =>
  Array.isArray(v) ? ALL_ACTIONS.filter((a) => v.includes(a)) : [];

/** Lista de peças do perfil ('' = sem perfil: registro próprio), sem lixo nem repetição. */
function loadList(id: string, list: ActionList, kv: KV | null): Action[] {
  if (!id) return validActions(readJSON(kv, GUEST_LIST[list]));
  return validActions(loadProfiles(kv).find((p) => p.id === id)?.[list]);
}
function addToList(id: string, list: ActionList, a: Action, kv: KV | null) {
  const cur = loadList(id, list, kv);
  if (cur.includes(a)) return;
  if (!id) return writeJSON(kv, GUEST_LIST[list], [...cur, a]);
  saveProfiles(loadProfiles(kv).map((p) => (p.id === id ? { ...p, [list]: [...cur, a] } : p)), kv);
}

/**
 * Peças que a pessoa já acertou alguma vez ('' = sem perfil). Até acertar uma peça, quando
 * ela é pedida, a mão animada mostra o gesto e o prazo é o de peça nova.
 */
export const loadLearned = (id: string, kv = ls()) => loadList(id, 'learned', kv);
export const addLearned = (id: string, a: Action, kv = ls()) => addToList(id, 'learned', a, kv);
/** Lições do Aprender com ⭐ ('' = sem perfil). */
export const loadStars = (id: string, kv = ls()) => loadList(id, 'stars', kv);
export const addStar = (id: string, a: Action, kv = ls()) => addToList(id, 'stars', a, kv);

/**
 * Recordes guardados ('' = sem perfil: o registro geral, que também tem os dos modos de grupo).
 * Para o álbum saber o que a pessoa já tinha conquistado antes dele (album.ts, `pastStickers`).
 */
export function loadBests(id: string, kv = ls()): Record<string, number> {
  const v: unknown = id ? loadProfiles(kv).find((p) => p.id === id)?.best : readJSON(kv, 'bopit.best');
  if (!v || typeof v !== 'object') return {};
  return Object.fromEntries(Object.entries(v).filter(([, n]) => typeof n === 'number' && n > 0)) as Record<string, number>;
}

/** Figurinhas do álbum ('' = sem perfil), sem repetição. Use `loadStickers` (album.ts), que descarta as que não existem. */
export function loadStickerIds(id: string, kv = ls()): string[] {
  const v: unknown = id ? loadProfiles(kv).find((p) => p.id === id)?.stickers : readJSON(kv, GUEST_STICKERS);
  return Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : [];
}
export function saveStickerIds(id: string, ids: string[], kv = ls()) {
  if (!id) return writeJSON(kv, GUEST_STICKERS, ids);
  saveProfiles(loadProfiles(kv).map((p) => (p.id === id ? { ...p, stickers: ids } : p)), kv);
}

function rosterIds(kv: KV | null): string[] {
  const v = readJSON<string[]>(kv, ROSTER);
  return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
}
/** Passa!: quem jogou da última vez, na ordem da vez. */
export function loadRoster(kv = ls()): Profile[] {
  const all = loadProfiles(kv);
  return rosterIds(kv)
    .map((id) => all.find((p) => p.id === id))
    .filter((p): p is Profile => !!p)
    .slice(0, MAX_PLAYERS);
}
export const saveRoster = (ids: string[], kv = ls()) => writeJSON(kv, ROSTER, ids);
