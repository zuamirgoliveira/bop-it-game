/**
 * Álbum de figurinhas (proposta, 7.11): marcos que cada pessoa coleciona jogando. É uma coleção
 * sem punição: nada se perde, não há sequência diária nem prazo. Cada perfil tem o seu álbum;
 * quem joga sem perfil tem um registro próprio. As regras são funções puras (testadas em
 * album.test.ts); o runner e o Aprender chamam `award` nos momentos certos. O desenho de cada
 * figurinha fica em components/Sticker.tsx.
 */
import { ALL_ACTIONS, EXTRAS, UNLOCK_EVERY } from './actions';
import { type KV, loadBests, loadLearned, loadStars, loadStickerIds, saveStickerIds } from './players';
import { LIVES } from './tuning';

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
  { id: 'campeao', name: 'Campeão do Passa!', how: 'Vença uma partida do Passa!' },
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

/** O que a conta já guardava antes do álbum existir. */
export interface PastFacts {
  /** Recordes por modo (os de grupo, como `passa`, não contam: são do grupo). */
  best: Record<string, number>;
  /** Peças diferentes já acertadas e lições com ⭐. */
  learned: number;
  stars: number;
}
/** Modos solo com recorde (o Beat está oculto no menu, mas quem jogou guardou o recorde). */
const SOLO_MODES = ['vox', 'beat', 'acao'];

/**
 * Figurinhas que a conta já tinha conquistado antes do álbum (C2): sem isto, quem jogava antes
 * abria o álbum vazio, com 15 estrelas e recorde de 40. Só as que os dados guardados provam:
 * - recorde maior que 0 num modo solo: houve um acerto numa partida;
 * - uma estrela no Aprender; as 15 peças já acertadas;
 * - recorde do Ação de 10 pontos: uma peça foi liberada; de 120, todas;
 * - sequência: com até `LIVES` vidas, um recorde de N tem uma sequência de pelo menos N / LIVES
 *   (os erros que não encerram partem o placar em no máximo `LIVES` pedaços).
 * Ficam de fora as que nada guardado prova: Velocidade 5 (dependia da aceleração escolhida), Recorde
 * batido, Desafio cumprido, Turma de 4 e Campeão.
 */
export function pastStickers(f: PastFacts): StickerId[] {
  const top = Math.max(0, ...SOLO_MODES.map((m) => f.best[m] ?? 0));
  const acao = f.best.acao ?? 0;
  const out: StickerId[] = [];
  if (top > 0) out.push('primeiro');
  if (f.stars > 0) out.push('estrela');
  for (const [n, id] of STREAK_STICKERS) if (Math.ceil(top / LIVES) >= n) out.push(id);
  if (acao >= UNLOCK_EVERY) out.push('pecaNova');
  if (acao >= UNLOCK_EVERY * EXTRAS.length) out.push('todasPecas');
  if (f.learned >= ALL_ACTIONS.length) out.push('sabeTodas');
  return IDS.filter((s) => out.includes(s));
}

/**
 * As figurinhas guardadas, mais as de antes do álbum (que ficam coladas na primeira leitura).
 * `now` são as que estão sendo ganhas agora: os dados que as provam já foram gravados (a estrela, a
 * 15ª peça), e contá-las como "de antes" esconderia o "Figurinha nova!".
 */
function haveIds(id: string, kv?: KV, now: StickerId[] = []): string[] {
  const have = loadStickerIds(id, kv);
  const past = pastStickers({
    best: loadBests(id, kv),
    learned: loadLearned(id, kv).length,
    stars: loadStars(id, kv).length,
  }).filter((s) => !have.includes(s) && !now.includes(s));
  if (!past.length) return have;
  const all = [...have, ...past];
  saveStickerIds(id, all, kv);
  return all;
}

/** Figurinhas que a pessoa já tem ('' = sem perfil), na ordem do álbum. */
export function loadStickers(id: string, kv?: KV): StickerId[] {
  const have = haveIds(id, kv);
  return IDS.filter((s) => have.includes(s));
}

/** Cola no álbum as figurinhas que a pessoa ainda não tem; devolve só as novas, na ordem do álbum. */
export function award(id: string, ids: StickerId[], kv?: KV): StickerId[] {
  const have = haveIds(id, kv, ids);
  const fresh = IDS.filter((s) => ids.includes(s) && !have.includes(s));
  if (fresh.length) saveStickerIds(id, [...have, ...fresh], kv);
  return fresh;
}
