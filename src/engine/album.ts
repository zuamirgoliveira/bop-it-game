/**
 * Álbum de figurinhas (proposta, 7.11): marcos que cada pessoa coleciona jogando. É uma coleção
 * sem punição: nada se perde, não há sequência diária nem prazo. Cada perfil tem o seu álbum;
 * quem joga sem perfil tem um registro próprio. As regras são funções puras (testadas em
 * album.test.ts); o runner e o Aprender chamam `award` nos momentos certos. O desenho de cada
 * figurinha fica em components/Sticker.tsx.
 */
import { ALL_ACTIONS } from './actions';
import { type KV, loadStickerIds, saveStickerIds } from './players';

export type StickerId =
  | 'primeiro'
  | 'estrela'
  | 'desafio'
  | 'seguidos10'
  | 'recorde'
  | 'velocidade5'
  | 'pecaNova'
  | 'seguidos25'
  | 'sabeTodas'
  | 'todasPecas'
  | 'turma'
  | 'campeao';

export interface Sticker {
  id: StickerId;
  /** Nome curto, embaixo da figurinha. */
  name: string;
  /** Como ganhar: aparece no álbum enquanto a figurinha falta. */
  how: string;
}

/** Acertos seguidos das figurinhas de sequência. */
export const STREAK_STICKERS: [number, StickerId][] = [
  [10, 'seguidos10'],
  [25, 'seguidos25'],
];
/** Nível de velocidade da figurinha "Velocidade 5". */
export const SPEED_STICKER_LEVEL = 5;
/** Pessoas no Passa! para a "Turma de 4". */
export const CREW_SIZE = 4;

/** As figurinhas, na ordem do álbum: das primeiras conquistas às mais difíceis. */
export const STICKERS: Sticker[] = [
  { id: 'primeiro', name: 'Primeiro acerto', how: 'Acerte uma peça numa partida.' },
  { id: 'estrela', name: 'Primeira estrela', how: 'Ganhe uma estrela no Aprender.' },
  { id: 'desafio', name: 'Desafio cumprido', how: 'Vença um desafio do Aprender.' },
  { id: 'seguidos10', name: '10 seguidos', how: 'Faça 10 acertos seguidos.' },
  { id: 'recorde', name: 'Recorde batido', how: 'Passe o seu recorde.' },
  { id: 'velocidade5', name: 'Velocidade 5', how: 'Chegue à velocidade 5.' },
  { id: 'pecaNova', name: 'Peça nova', how: 'Libere uma peça no Ação.' },
  { id: 'seguidos25', name: '25 seguidos', how: 'Faça 25 acertos seguidos.' },
  { id: 'sabeTodas', name: 'Sabe as 15', how: 'Acerte cada uma das 15 peças.' },
  { id: 'todasPecas', name: 'Todas liberadas', how: 'Libere todas as peças do Ação.' },
  { id: 'turma', name: 'Turma de 4', how: 'Jogue o Passa! com 4 pessoas.' },
  { id: 'campeao', name: 'Campeão do Passa!', how: 'Vença uma partida do Passa!.' },
];
const IDS = STICKERS.map((s) => s.id);

export const stickerById = (id: StickerId): Sticker => STICKERS.find((s) => s.id === id)!;

/** O que aconteceu num acerto, para as figurinhas que vêm dele. */
export interface HitFacts {
  /** Acertos seguidos de quem acertou (no Passa!, na vez dele). */
  streak: number;
  /** O placar passou o recorde (modos solo com recorde). */
  record: boolean;
  /** Ação solo: o acerto liberou uma peça; `allUnlocked`: e não falta mais nenhuma. */
  unlocked: boolean;
  allUnlocked: boolean;
  /** Quantas peças diferentes a pessoa já acertou alguma vez, contando esta. */
  learned: number;
}

/** Figurinhas que um acerto pode dar (as que a pessoa já tem são descartadas em `award`). */
export function hitStickers(f: HitFacts): StickerId[] {
  const out: StickerId[] = ['primeiro'];
  for (const [n, id] of STREAK_STICKERS) if (f.streak >= n) out.push(id);
  if (f.record) out.push('recorde');
  if (f.unlocked) out.push('pecaNova');
  if (f.allUnlocked) out.push('todasPecas');
  if (f.learned >= ALL_ACTIONS.length) out.push('sabeTodas');
  return out;
}

/** Figurinha de uma aceleração (modos solo: no Passa!, a velocidade é do grupo). */
export const speedStickers = (level: number): StickerId[] => (level >= SPEED_STICKER_LEVEL ? ['velocidade5'] : []);

/** Fim do Passa!: a "Turma de 4" para todos (com 4 pessoas) e o "Campeão" para quem venceu. */
export function passStickers(players: string[], winner: string): [string, StickerId][] {
  const out: [string, StickerId][] = [];
  if (players.length >= CREW_SIZE) for (const p of players) out.push([p, 'turma']);
  out.push([winner, 'campeao']);
  return out;
}

/** Figurinhas que a pessoa já tem ('' = sem perfil), na ordem do álbum. */
export function loadStickers(id: string, kv?: KV): StickerId[] {
  const have = loadStickerIds(id, kv);
  return IDS.filter((s) => have.includes(s));
}

/** Cola no álbum as figurinhas que a pessoa ainda não tem; devolve só as novas, na ordem do álbum. */
export function award(id: string, ids: StickerId[], kv?: KV): StickerId[] {
  const have = loadStickerIds(id, kv);
  const fresh = IDS.filter((s) => ids.includes(s) && !have.includes(s));
  if (fresh.length) saveStickerIds(id, [...have, ...fresh], kv);
  return fresh;
}
