/**
 * Jogadores dos modos multijogador (por enquanto, só o Passa!).
 * Os últimos usados ficam no localStorage para não precisar digitar toda vez.
 */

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
}

export const AVATARS = ['🦁', '🐸', '🐼', '🦊', '🐯', '🐵', '🐰', '🐶'];
export const COLORS = ['#ff9f1c', '#2ec4b6', '#e71d36', '#9b5de5'];
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;

/** Rótulos de "Tempo extra". Sem ⚡ no "Nenhum", para não confundir com o modo Ação. */
export const HELP: Record<Help, { label: string; icon: string; extraBeats: number }> = {
  nenhuma: { label: 'Nenhum', icon: '', extraBeats: 0 },
  pouca: { label: 'Um pouco', icon: '🐇', extraBeats: 1 },
  muita: { label: 'Bastante', icon: '🐢', extraBeats: 2 },
};
/** Ordem na tela, igual em todo lugar: do mais tempo para o nenhum. */
export const HELP_ORDER: Help[] = ['muita', 'pouca', 'nenhuma'];

export function newPlayer(index: number, taken: Player[] = []): Player {
  const avatar = AVATARS.find((a) => !taken.some((p) => p.avatar === a)) ?? AVATARS[index % AVATARS.length];
  const color = COLORS.find((c) => !taken.some((p) => p.color === c)) ?? COLORS[index % COLORS.length];
  return { id: `p${Date.now().toString(36)}${index}`, name: `Jogador ${index + 1}`, avatar, color, help: 'nenhuma' };
}

const KEY = 'bopit.players';

export function loadPlayers(): Player[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (Array.isArray(v) && v.length >= MIN_PLAYERS) return v.slice(0, MAX_PLAYERS);
  } catch {
    /* armazenamento indisponível ou corrompido */
  }
  const a = newPlayer(0);
  return [a, newPlayer(1, [a])];
}

export function savePlayers(players: Player[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(players));
  } catch {
    /* armazenamento indisponível */
  }
}
