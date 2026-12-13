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

export const getBest = (mode: string): number => read<Record<string, number>>('bopit.best', {})[mode] ?? 0;
export function setBest(mode: string, score: number) {
  write('bopit.best', { ...read<Record<string, number>>('bopit.best', {}), [mode]: score });
}
