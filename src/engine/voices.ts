import { VoiceKey } from './actions';

/** Gravação processada: PCM mono pronto para virar AudioBuffer. */
export interface Recording {
  pcm: Float32Array;
  sampleRate: number;
}

/** Chave de uma gravação: um comando, o "Passa!" ou o nome de um perfil (`name:<id>`). */
export type RecKey = VoiceKey | `name:${string}`;
export const nameKey = (profileId: string): RecKey => `name:${profileId}`;

const DB = 'bopit';
const STORE = 'voices';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const saveVoice = (k: RecKey, r: Recording) => tx('readwrite', (s) => s.put(r, k));
export const deleteVoice = (k: RecKey) => tx('readwrite', (s) => s.delete(k));
export const getVoice = (k: RecKey) => tx<Recording | undefined>('readonly', (s) => s.get(k));
/** Apagar dados: todas as gravações (comandos, "Passa!" e nomes). */
export const clearVoices = () => tx('readwrite', (s) => s.clear());
/** Perfil apagado: o nome gravado vai junto (sem erro se não houver). */
export const forgetName = (profileId: string) => deleteVoice(nameKey(profileId)).catch(() => {});

export function toBuffer(ctx: BaseAudioContext, r: Recording): AudioBuffer {
  const buf = ctx.createBuffer(1, r.pcm.length, r.sampleRate);
  buf.copyToChannel(r.pcm, 0);
  return buf;
}

/** Carrega todas as gravações existentes como AudioBuffers. */
export async function loadVoices(ctx: BaseAudioContext, actions: VoiceKey[]) {
  const out: Partial<Record<VoiceKey, AudioBuffer>> = {};
  try {
    for (const a of actions) {
      const r = await getVoice(a);
      if (r) out[a] = toBuffer(ctx, r);
    }
  } catch {
    /* IndexedDB indisponível: segue com voz sintética */
  }
  return out;
}

/** Nomes gravados dos perfis (id → gravação), para chamar a vez no Passa!. */
export async function loadNames(ctx: BaseAudioContext, profileIds: string[]) {
  const out: Record<string, AudioBuffer> = {};
  try {
    for (const id of profileIds) {
      const r = await getVoice(nameKey(id));
      if (r) out[id] = toBuffer(ctx, r);
    }
  } catch {
    /* IndexedDB indisponível: segue com voz sintética */
  }
  return out;
}

/**
 * Corta silêncio do início/fim (a sílaba cai cravada na batida),
 * limita a duração e normaliza o volume.
 */
export function processRecording(input: Float32Array, sampleRate: number, maxSeconds = 1.2): Recording | null {
  let peak = 0;
  for (const s of input) peak = Math.max(peak, Math.abs(s));
  if (peak < 0.01) return null; // só silêncio

  const threshold = Math.max(0.02, peak * 0.12);
  let start = input.findIndex((s) => Math.abs(s) >= threshold);
  let end = input.length - 1;
  while (end > start && Math.abs(input[end]) < threshold) end--;

  start = Math.max(0, start - Math.round(0.005 * sampleRate)); // 5 ms de folga
  end = Math.min(input.length, end + Math.round(0.08 * sampleRate), start + Math.round(maxSeconds * sampleRate));

  const gain = 0.95 / peak;
  const pcm = new Float32Array(end - start);
  const fade = Math.min(pcm.length, Math.round(0.02 * sampleRate));
  for (let i = 0; i < pcm.length; i++) {
    const f = i >= pcm.length - fade ? (pcm.length - i) / fade : 1; // fade-out sem estalo
    pcm[i] = input[start + i] * gain * f;
  }
  return { pcm, sampleRate };
}
