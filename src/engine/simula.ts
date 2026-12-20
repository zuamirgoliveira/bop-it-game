/**
 * Simulador do runner para os testes (sem navegador): áudio falso que anota cada som agendado,
 * relógio de áudio controlado, armazenamento em memória e um jogador-robô que responde a cada
 * comando. Só os testes importam este arquivo (o app nunca).
 *
 * Uso, num arquivo de teste (o vi.mock precisa ficar no próprio teste):
 *   vi.mock('./audio', async () => (await import('./simula')).audioMock());
 *   vi.mock('./voices', async () => (await import('./simula')).voicesMock());
 *   const sim = await prepara();   // antes de importar o runner
 *   const { Runner } = await import('./runner');
 */
import { vi } from 'vitest';
import type { Action } from './actions';

/** Som agendado no áudio falso: o que, quando (tempo de áudio) e, na voz, a peça. */
export interface Som {
  tipo: string;
  t: number;
  acao?: string;
}

/** Relógio de áudio da simulação (segundos), o mesmo que o áudio falso devolve em `now`. */
export const relogio = { t: 0, latencia: 0 };
export const sons: Som[] = [];

/** AudioEngine falso: o mesmo formato, sem som; anota tudo o que o jogo agenda. */
class AudioFalso {
  voices: Record<string, unknown> = {};
  names: Record<string, unknown> = {};
  ctx = {
    state: 'running',
    get currentTime() {
      return relogio.t;
    },
    get outputLatency() {
      return relogio.latencia;
    },
    baseLatency: 0,
  };
  get now() {
    return relogio.t;
  }
  get outputLatency() {
    return relogio.latencia;
  }
  async unlock() {}
  setMix() {}
  setMuted() {}
  beat(t: number, index: number, _spb: number, countin: boolean) {
    sons.push({ tipo: countin ? 'contagem' : 'batida', t, acao: String(index) });
  }
  voice(acao: string, t: number) {
    sons.push({ tipo: 'voz', t, acao });
  }
  actionSfx(acao: string, t: number) {
    sons.push({ tipo: 'efeito', t, acao });
  }
  callName(id: string, _fala: string, t: number) {
    sons.push({ tipo: 'nome', t, acao: id });
  }
  say() {}
  fail(t: number) {
    sons.push({ tipo: 'erro', t });
  }
  speedup(t: number) {
    sons.push({ tipo: 'acelera', t });
  }
  fanfare(t: number) {
    sons.push({ tipo: 'fanfarra', t });
  }
  pass(t: number) {
    sons.push({ tipo: 'apito', t });
  }
  preview() {}
  clicks() {
    return () => {};
  }
}

export const audioMock = () => ({
  AudioEngine: AudioFalso,
  soundMix: () => ({ music: 3, voice: 3, sfx: 3, soft: false, voiceRate: 'rapida' }),
});

export const voicesMock = () => ({
  loadVoices: async () => ({}),
  loadNames: async () => ({}),
  forgetName: async () => {},
});

/** localStorage em memória. */
export function memoria(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
  };
}

/**
 * Ambiente de navegador mínimo, com timers falsos do Vitest (o `tick` do runner roda a cada
 * 25 ms de `avanca`). Chamar antes de importar o runner.
 */
export function prepara() {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance', 'Date'] });
  const g = globalThis as Record<string, unknown>;
  g.localStorage = memoria();
  g.window = globalThis;
  g.screen = {};
  g.addEventListener = () => {};
  g.removeEventListener = () => {};
  relogio.t = 0;
  relogio.latencia = 0;
  sons.length = 0;
}

/** Avança o relógio de áudio e os timers juntos, em passos de 5 ms. */
export async function avanca(ms: number, aCada?: () => void) {
  for (let feito = 0; feito < ms; feito += 5) {
    relogio.t += 0.005;
    vi.advanceTimersByTime(5);
    aCada?.();
  }
  await Promise.resolve();
}

/** O que o robô vê do runner (o snapshot, sem depender do tipo inteiro). */
export interface Visao {
  status: string;
  command: Action | null;
  commandId: number;
  score: number;
  pass: { readyAt: number; current: string; hits: Record<string, number> } | null;
}

/**
 * Jogador-robô: responde cada comando `reacao` ms depois de ele aparecer na tela, com a peça
 * certa, até `erra(snapshot)` dizer que é hora de errar: aí toca a peça errada (ou, com
 * `erro: 'tempo'`, deixa o prazo estourar). No Passa!, aperta o "Pronto!" assim que ele aceita.
 */
export function robo(
  r: { getSnapshot(): Visao; input(a: Action): void; resume(): void },
  o: { reacao?: number; erra?: (s: Visao) => boolean; erro?: 'peca' | 'tempo' } = {},
) {
  const reacao = o.reacao ?? 300;
  let visto = -1;
  let quando = Infinity;
  return () => {
    const s = r.getSnapshot();
    if (s.status === 'passing' && s.pass && performance.now() >= s.pass.readyAt) r.resume();
    if (s.status !== 'playing' || !s.command) return;
    if (s.commandId !== visto) {
      visto = s.commandId;
      quando = performance.now() + reacao;
    }
    if (performance.now() < quando) return;
    quando = Infinity;
    if (o.erra?.(s)) {
      if (o.erro !== 'tempo') r.input(s.command === 'bop' ? 'twist' : 'bop');
      return;
    }
    r.input(s.command);
  };
}

/** Avança até `pronto()` (ou estoura `maxMs`), rodando o robô a cada passo. */
export async function ate(pronto: () => boolean, passo: () => void, maxMs = 600_000) {
  for (let feito = 0; feito < maxMs && !pronto(); feito += 25) await avanca(25, passo);
  if (!pronto()) throw new Error(`a simulação não chegou lá em ${maxMs / 1000} s`);
}
