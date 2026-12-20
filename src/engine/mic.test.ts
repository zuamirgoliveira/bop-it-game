/**
 * C3 (docs/andamento-correcoes.md): na partida, o microfone abre uma vez e fica aberto entre um
 * Grita! e outro; abrir e fechar a cada comando cortava o som no Android.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MicMeter } from './mic';

let abertos: { parado: boolean }[] = [];
/** Resolve o próximo pedido de microfone (o Android pode demorar). */
let libera: (() => void)[] = [];

function trilha() {
  const t = { parado: false, stop: () => void (t.parado = true) };
  abertos.push(t);
  return t;
}
const ctx = {
  createMediaStreamSource: () => ({ connect() {}, disconnect() {} }),
  createAnalyser: () => ({ fftSize: 0, getFloatTimeDomainData() {} }),
} as unknown as AudioContext;

beforeEach(() => {
  abertos = [];
  libera = [];
  vi.useFakeTimers();
  const g = globalThis as Record<string, unknown>;
  g.window = globalThis;
  vi.stubGlobal('navigator', {
    mediaDevices: {
      getUserMedia: () =>
        new Promise((ok) => {
          libera.push(() => {
            const t = trilha();
            ok({ getTracks: () => [t] });
          });
        }),
    },
  });
});

/** Deixa o Android responder a todos os pedidos pendentes. */
async function responde() {
  while (libera.length) libera.shift()!();
  await vi.advanceTimersByTimeAsync(0);
}

describe('microfone na partida (hold)', () => {
  it('abre uma vez e fica aberto entre um Grita! e outro; fecha no release', async () => {
    const m = new MicMeter();
    const h = m.hold(ctx);
    await responde();
    await h;
    expect(m.available).toBe(true);
    for (let i = 0; i < 3; i++) {
      const a = m.arm(ctx, () => {}, () => {});
      await responde();
      await a;
      m.disarm();
    }
    expect(abertos).toHaveLength(1);
    expect(abertos[0].parado).toBe(false);
    m.release();
    expect(abertos[0].parado).toBe(true);
  });

  it('pausa enquanto o Android ainda abre: o microfone não fica aberto', async () => {
    const m = new MicMeter();
    const h = m.hold(ctx);
    m.release();
    await responde();
    await h;
    expect(abertos).toHaveLength(1);
    expect(abertos[0].parado).toBe(true);
  });

  it('fora da partida (Aprender), cada disarm fecha o microfone', async () => {
    const m = new MicMeter();
    m.available = true;
    const a = m.arm(ctx, () => {}, () => {});
    await responde();
    await a;
    expect(abertos[0].parado).toBe(false);
    m.disarm();
    expect(abertos[0].parado).toBe(true);
  });

  it('sem permissão, o Grita! vira botão (available = false)', async () => {
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: () => Promise.reject(new Error('negado')) } });
    const m = new MicMeter();
    await m.hold(ctx);
    expect(m.available).toBe(false);
  });
});
