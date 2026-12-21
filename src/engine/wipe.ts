/**
 * Apagar dados (Área dos adultos): vozes gravadas, perfis e pontuação, em qualquer combinação.
 * Só as regras do armazenamento; o diálogo é o WipeDialog.
 *
 * - **Vozes:** todas as gravações (comandos, "Passa!" e nomes), no IndexedDB.
 * - **Perfis:** todos os perfis, com o que é de cada um (ajustes, recordes, figurinhas, estrelas,
 *   peças aprendidas), o nome gravado e o relatório. Quem joga sem perfil e os recordes do grupo
 *   ficam.
 * - **Pontuação:** recordes (de todos: perfis, sem perfil e grupo), figurinhas, estrelas e peças
 *   aprendidas do Aprender e o relatório. Os perfis ficam, com os ajustes. As estrelas e as peças
 *   aprendidas vão junto porque provam figurinhas (as de antes do álbum, `pastStickers`): se
 *   ficassem, o álbum voltaria com elas.
 */

import { type KV, loadProfiles, saveProfiles, saveRoster, setActiveId } from './players';
import { loadStats } from './stats';
import { clearVoices, forgetName } from './voices';

export type WipePart = 'vozes' | 'perfis' | 'pontuacao';

/** Na ordem da tela. */
export const WIPE_PARTS: WipePart[] = ['vozes', 'perfis', 'pontuacao'];

const ls = (): KV | null => (typeof localStorage === 'undefined' ? null : localStorage);

function write(kv: KV | null, key: string, v: unknown) {
  try {
    kv?.setItem(key, JSON.stringify(v));
  } catch {
    /* armazenamento indisponível */
  }
}

/**
 * Apaga todos os perfis. A lista fica vazia (e não ausente: sem ela, `loadProfiles` refaria os
 * jogadores antigos do Passa!, que também se apagam). Devolve os ids, para apagar os nomes gravados.
 */
export function wipeProfiles(kv = ls()): string[] {
  const ids = loadProfiles(kv).map((p) => p.id);
  saveProfiles([], kv);
  setActiveId('', kv);
  saveRoster([], kv);
  write(kv, 'bopit.players', []);
  const stats = loadStats(kv);
  for (const id of ids) delete stats[id];
  write(kv, 'bopit.stats', stats);
  return ids;
}

/** Zera a pontuação de todos, sem apagar os perfis nem os ajustes deles. */
export function wipeScores(kv = ls()) {
  saveProfiles(
    loadProfiles(kv).map((p) => ({ ...p, best: {}, stickers: [], stars: [], learned: [] })),
    kv,
  );
  write(kv, 'bopit.best', {});
  write(kv, 'bopit.stickers', []);
  write(kv, 'bopit.stars', []);
  write(kv, 'bopit.learned', []);
  write(kv, 'bopit.stats', {});
}

/**
 * Apaga o que foi escolhido. As vozes saem do IndexedDB; quem guarda gravações na memória (o
 * áudio do jogo) limpa as suas (`runner.forgetVoices`). Com os perfis apagados, os nomes gravados
 * deles saem junto, mesmo sem as vozes escolhidas (como ao apagar um perfil só).
 */
export async function wipe(parts: WipePart[], kv = ls()): Promise<void> {
  if (parts.includes('perfis')) {
    const ids = wipeProfiles(kv);
    if (!parts.includes('vozes')) await Promise.all(ids.map(forgetName));
  }
  if (parts.includes('pontuacao')) wipeScores(kv);
  if (parts.includes('vozes')) await clearVoices().catch(() => {});
}
