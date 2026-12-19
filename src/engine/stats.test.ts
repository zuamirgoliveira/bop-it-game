import { describe, expect, it } from 'vitest';
import type { KV, Player } from './players';
import {
  REPORT_MIN, clearStats, helpsOf, loadStats, recordFail, recordGame, recordHit, recordLesson, summarize,
} from './stats';

/** localStorage de mentira, em memória. */
function memory(init: Record<string, string> = {}): KV {
  const data = new Map(Object.entries(init));
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

describe('relatório local', () => {
  it('acerto conta na peça, com o tempo de reação', () => {
    const kv = memory();
    recordHit('ana', 'bop', 0.4, kv);
    recordHit('ana', 'bop', 0.6, kv);
    expect(loadStats(kv).ana.pieces.bop).toMatchObject({ hits: 2, reactMs: 1000, reactN: 2 });
  });

  it('antes da hora conta na peça tocada; peça errada e tempo, na peça pedida', () => {
    const kv = memory();
    recordFail('ana', 'early', 'twist', 'bop', kv);
    recordFail('ana', 'early', undefined, 'bop', kv);
    recordFail('ana', 'wrong', 'twist', 'pull', kv);
    recordFail('ana', 'timeout', 'hammer', undefined, kv);
    const p = loadStats(kv).ana.pieces;
    expect(p.bop).toMatchObject({ early: 2, wrong: 0 });
    expect(p.twist).toMatchObject({ early: 0, wrong: 1, instead: { pull: 1 } });
    expect(p.hammer).toMatchObject({ timeout: 1 });
  });

  it('cada pessoa tem o seu registro, e zerar uma não mexe nas outras', () => {
    const kv = memory();
    recordHit('ana', 'bop', 0.5, kv);
    recordHit('', 'pull', 0.5, kv);
    clearStats('ana', kv);
    expect(Object.keys(loadStats(kv))).toEqual(['']);
  });

  it('partidas contam as ajudas ligadas', () => {
    const kv = memory();
    const vo: Player = { id: 'vo', name: 'Vovó', avatar: '🐧', color: '#fff', help: 'pouca', tune: { oneTap: true, errors: 'vidas' } };
    recordGame('vo', helpsOf(vo, 'vidas'), kv);
    recordGame('vo', helpsOf(vo, 'acaba'), kv); // Passa!: quem erra sai, sem vidas
    expect(loadStats(kv).vo).toMatchObject({ games: 2, helps: { tempoExtra: 2, umToque: 2, vidas: 1 } });
    expect(helpsOf(null, 'acaba')).toEqual([]);
  });

  it('registro estragado não quebra a leitura', () => {
    expect(loadStats(memory({ 'bopit.stats': '{oops' }))).toEqual({});
    const s = loadStats(memory({ 'bopit.stats': JSON.stringify({ ana: { games: -3, pieces: { bop: { hits: 'x' }, zzz: {} } } }) }));
    expect(s.ana).toMatchObject({ games: 0, pieces: { bop: { hits: 0 } } });
    expect(s.ana.pieces).not.toHaveProperty('zzz');
  });

  it('resumo: frases só com casos suficientes', () => {
    const kv = memory();
    for (let i = 0; i < REPORT_MIN - 1; i++) recordFail('ana', 'timeout', 'hammer', undefined, kv);
    expect(summarize(loadStats(kv).ana).highlights).toEqual([]);
  });

  it('resumo: a peça que mais estoura o tempo, a mais trocada e a reação mais lenta', () => {
    const kv = memory();
    recordFail('ana', 'timeout', 'hammer', undefined, kv);
    recordFail('ana', 'timeout', 'hammer', undefined, kv);
    recordFail('ana', 'timeout', 'bop', undefined, kv);
    recordFail('ana', 'timeout', 'saw', undefined, kv);
    recordFail('ana', 'timeout', 'saw', undefined, kv);
    for (let i = 0; i < 3; i++) recordFail('ana', 'wrong', 'twist', 'pull', kv);
    for (let i = 0; i < 3; i++) recordHit('ana', 'bop', 0.5, kv);
    for (let i = 0; i < 3; i++) recordHit('ana', 'golf', 1.8, kv);
    const r = summarize(loadStats(kv).ana);
    expect(r).toMatchObject({ hits: 6, wrong: 3, timeout: 5, errors: 8, reactMs: 1150 });
    expect(r.highlights).toEqual([
      'Martela! causa 40% dos erros por tempo.',
      'Quando o jogo pede Gira!, toca Puxa! (3 vezes).',
      'Reação mais lenta: Tacada!, 1,8 s em média.',
    ]);
  });

  it('resumo: lição deixada antes da ⭐', () => {
    const kv = memory();
    for (let i = 0; i < 3; i++) recordLesson('ana', 'golf', 'open', kv);
    recordLesson('ana', 'golf', 'done', kv);
    recordLesson('ana', 'bop', 'open', kv);
    recordLesson('ana', 'bop', 'done', kv);
    expect(summarize(loadStats(kv).ana).highlights).toEqual(['Lição deixada antes da ⭐: Tacada! (2 vezes).']);
  });
});
