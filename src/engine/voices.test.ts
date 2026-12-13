import { describe, expect, it } from 'vitest';
import { processRecording } from './voices';

describe('processRecording', () => {
  const sr = 1000;
  it('corta silêncio inicial e normaliza o volume', () => {
    const input = new Float32Array(2000);
    for (let i = 500; i < 800; i++) input[i] = 0.3 * Math.sin(i);
    const r = processRecording(input, sr)!;
    const firstLoud = r.pcm.findIndex((s) => Math.abs(s) > 0.1);
    expect(firstLoud).toBeLessThanOrEqual(10); // ≤ 5 ms de folga + 1º pico
    expect(Math.max(...r.pcm.map(Math.abs))).toBeCloseTo(0.95, 1);
    expect(r.pcm.length).toBeLessThan(450);
  });

  it('rejeita gravação silenciosa', () => {
    expect(processRecording(new Float32Array(1000), sr)).toBeNull();
  });

  it('limita a duração máxima', () => {
    const input = new Float32Array(5000).map((_, i) => 0.5 * Math.sin(i));
    expect(processRecording(input, sr, 1.2)!.pcm.length).toBe(1200);
  });
});
