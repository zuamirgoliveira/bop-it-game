/**
 * Calibrar o ritmo por toque (Área dos adultos): o app toca 4 batidas para escutar e 8
 * para tocar junto. A mediana da diferença entre cada toque e a sua batida vira o "atraso
 * do som" (`latencyMs`), o mesmo valor do ajuste fino em milissegundos.
 *
 * Os tempos são do relógio do áudio. Os toques já chegam com a latência de saída
 * descontada, como em `Runner.heardNow`, mas sem o ajuste antigo (é ele que se mede).
 */
export const CAL_BPM = 90;
/** Batidas para escutar antes de tocar junto. */
export const CAL_LISTEN = 4;
/** Batidas para tocar junto. */
export const CAL_TAPS = 8;
/** Toques válidos necessários (de 8). */
export const CAL_MIN = 5;
/** Limites do atraso, os mesmos do ajuste fino. */
export const LATENCY_MIN = -100;
export const LATENCY_MAX = 300;
/** Espalhamento dos toques (ms) acima do qual vale tentar de novo. */
export const CAL_LOOSE_MS = 60;

export interface Calibration {
  /** Atraso medido, em ms, arredondado a 10 e dentro dos limites. */
  ms: number;
  /** Quanto os toques variaram em torno do atraso (desvio mediano, ms). */
  spread: number;
  /** Toques que contaram. */
  taps: number;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * Atraso a partir dos toques: cada toque conta para a batida mais próxima, se estiver a
 * menos de meia batida dela, e só o primeiro toque de cada batida conta. Com menos de
 * `CAL_MIN` toques válidos, não mede (null).
 */
export function calibrate(beats: number[], taps: number[], spb: number): Calibration | null {
  const used = new Set<number>();
  const offsets: number[] = [];
  for (const t of [...taps].sort((a, b) => a - b)) {
    let near = -1;
    let dist = Infinity;
    beats.forEach((b, i) => {
      if (Math.abs(t - b) < dist) {
        dist = Math.abs(t - b);
        near = i;
      }
    });
    if (near < 0 || dist > spb / 2 || used.has(near)) continue;
    used.add(near);
    offsets.push(t - beats[near]);
  }
  if (offsets.length < CAL_MIN) return null;
  const mid = median(offsets);
  const ms = Math.min(LATENCY_MAX, Math.max(LATENCY_MIN, Math.round(mid * 100) * 10));
  return {
    ms: ms + 0, // sem "-0"
    spread: Math.round(median(offsets.map((o) => Math.abs(o - mid))) * 1000),
    taps: offsets.length,
  };
}
