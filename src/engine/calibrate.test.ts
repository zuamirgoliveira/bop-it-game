import { describe, expect, it } from 'vitest';
import { CAL_MIN, calibrate } from './calibrate';

const SPB = 60 / 90;
const beats = Array.from({ length: 8 }, (_, i) => 10 + i * SPB);

describe('calibrar o ritmo por toque', () => {
  it('mede o atraso constante dos toques', () => {
    const taps = beats.map((b) => b + 0.12);
    expect(calibrate(beats, taps, SPB)).toEqual({ ms: 120, spread: 0, taps: 8 });
  });

  it('usa a mediana: um toque fora da curva não muda o resultado', () => {
    const taps = beats.map((b, i) => b + (i === 3 ? 0.3 : 0.08));
    expect(calibrate(beats, taps, SPB)?.ms).toBe(80);
  });

  it('arredonda a 10 ms e aceita toques adiantados', () => {
    expect(calibrate(beats, beats.map((b) => b - 0.034), SPB)?.ms).toBe(-30);
    expect(calibrate(beats, beats.map((b) => b + 0.004), SPB)?.ms).toBe(0);
    expect(Object.is(calibrate(beats, beats.map((b) => b - 0.004), SPB)?.ms, 0)).toBe(true);
  });

  it('ignora toques longe das batidas e o segundo toque na mesma batida', () => {
    const taps = [...beats.map((b) => b + 0.1), beats[2] + 0.15, beats[7] + 0.5, beats[0] - 0.4];
    expect(calibrate(beats, taps, SPB)).toMatchObject({ ms: 100, taps: 8 });
  });

  it('sem toques suficientes, não mede', () => {
    expect(calibrate(beats, beats.slice(0, CAL_MIN - 1).map((b) => b + 0.1), SPB)).toBeNull();
    expect(calibrate(beats, [], SPB)).toBeNull();
  });

  it('fica dentro dos limites do ajuste fino', () => {
    expect(calibrate(beats, beats.map((b) => b + 0.33), SPB)?.ms).toBe(300);
  });

  it('mede quanto os toques variaram', () => {
    const taps = beats.map((b, i) => b + 0.1 + (i % 2 ? 0.08 : -0.08));
    expect(calibrate(beats, taps, SPB)).toMatchObject({ ms: 100, spread: 80 });
  });
});
