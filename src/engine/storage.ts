import { activeProfile, setProfileBest } from './players';

export interface Settings {
  muted: boolean;
  /** Ajuste fino de latência de áudio, em ms (positivo = som chega mais tarde). */
  latencyMs: number;
}

const DEFAULTS: Settings = { muted: false, latencyMs: 0 };

function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? { ...fallback, ...JSON.parse(v) } : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* armazenamento indisponível */
  }
}

let cache: Settings | null = null;
export const getSettings = (): Settings => (cache ??= read('bopit.settings', DEFAULTS));
export function saveSettings(p: Partial<Settings>) {
  cache = { ...getSettings(), ...p };
  write('bopit.settings', cache);
}

/**
 * Recorde de um modo. Nos modos solo, é do perfil ativo; sem perfil, vale o recorde geral
 * (o de antes dos perfis). No Passa!, é do grupo (acertos somados), nunca de um perfil.
 */
export function getBest(mode: string): number {
  const p = mode === 'passa' ? null : activeProfile();
  return p ? (p.best[mode] ?? 0) : (read<Record<string, number>>('bopit.best', {})[mode] ?? 0);
}
export function setBest(mode: string, score: number) {
  const p = mode === 'passa' ? null : activeProfile();
  if (p) return setProfileBest(p.id, mode, score);
  write('bopit.best', { ...read<Record<string, number>>('bopit.best', {}), [mode]: score });
}

/** Quem já passou pelas boas-vindas (ou já jogava antes delas). */
const WELCOMED = 'bopit.welcomed';

/**
 * Primeira abertura do app: nada do jogo guardado ainda. Quem já jogava antes das
 * boas-vindas tem alguma chave `bopit.*` (o menu grava a lista de perfis ao abrir) e
 * não vê a tela. Leia antes de o menu aparecer.
 */
export function isFirstOpen(kv: Pick<Storage, 'length' | 'key'> | null = typeof localStorage === 'undefined' ? null : localStorage): boolean {
  try {
    if (!kv) return false;
    for (let i = 0; i < kv.length; i++) if (kv.key(i)?.startsWith('bopit.')) return false;
    return true;
  } catch {
    return false; // armazenamento indisponível: segue direto para o menu
  }
}
export const markWelcomed = () => write(WELCOMED, true);
