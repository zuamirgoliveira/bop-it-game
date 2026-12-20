/**
 * C4 (docs/andamento-correcoes.md): Passa! com 3 jogadores, um com Tempo extra Bastante, peças do
 * Ação, jogado até o Grita! ser liberado. Confere, no que o runner agenda no áudio, que a batida
 * fica regular e que cada comando cai numa batida.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ate, memoria, prepara, relogio, robo, sons } from './simula';

vi.mock('./audio', async () => (await import('./simula')).audioMock());
vi.mock('./voices', async () => (await import('./simula')).voicesMock());

prepara();
const { Runner } = await import('./runner');

const P = (id: string, help: 'nenhuma' | 'muita') => ({ id, name: id, color: '#e71d36', avatar: '🐼', help });

/** Batidas de jogo (sem a contagem) agrupadas em trechos contínuos (cada vez, entre passagens). */
function trechos() {
  const batidas = sons.filter((s) => s.tipo === 'batida' || s.tipo === 'contagem');
  const out: (typeof batidas)[] = [];
  let atual: typeof batidas = [];
  for (const b of batidas) {
    const ant = atual.at(-1);
    // índice que não segue o anterior = retomada depois de uma passagem
    if (ant && Number(b.acao) !== Number(ant.acao) + 1) {
      out.push(atual);
      atual = [];
    }
    atual.push(b);
  }
  if (atual.length) out.push(atual);
  return out;
}

describe('Passa! com Ação até o Grita!', () => {
  beforeEach(() => {
    (globalThis as Record<string, unknown>).localStorage = memoria();
    sons.length = 0;
  });

  it.each([0, 1, 2, 3, 4])('batida regular e comandos na batida (sorteio %i)', async (semente) => {
    let x = semente + 1;
    vi.spyOn(Math, 'random').mockImplementation(() => ((x = (x * 16807) % 2147483647) / 2147483647));
    const r = new Runner();
    await r.startPass([P('ana', 'nenhuma'), P('bia', 'muita'), P('caio', 'nenhuma')], 'acao', { mic: false });
    // ninguém erra: o placar do grupo sobe até o Grita! entrar e mais 20 pontos
    let gritou = 0;
    const passo = robo(r as never, { reacao: 400 });
    await ate(() => {
      const s = r.getSnapshot();
      if (s.pool.includes('shout') && !gritou) gritou = s.score;
      return gritou > 0 && s.score >= gritou + 20;
    }, passo, 3_600_000);
    r.stop();

    for (const t of trechos()) {
      for (let i = 2; i < t.length; i++) {
        const a = t[i - 1].t - t[i - 2].t;
        const b = t[i].t - t[i - 1].t;
        // o intervalo só muda numa aceleração (sobe o BPM: intervalo menor, nunca maior)
        expect(b).toBeLessThanOrEqual(a + 1e-9);
        expect(b).toBeGreaterThan(0.35);
      }
    }
    const batidas = new Set(sons.filter((s) => s.tipo === 'batida').map((s) => s.t.toFixed(6)));
    const vozes = sons.filter((s) => s.tipo === 'voz' && s.acao !== 'pass');
    expect(vozes.length).toBeGreaterThan(30);
    for (const v of vozes) expect(batidas.has(v.t.toFixed(6)), `${v.acao} em ${v.t}`).toBe(true);
    expect(relogio.t).toBeGreaterThan(0);
    vi.restoreAllMocks();
  });
});
