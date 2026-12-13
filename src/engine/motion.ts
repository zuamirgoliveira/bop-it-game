/**
 * Reconhecedores de gesto por movimento — só acelerômetro (o Tab A9 pode não ter giroscópio).
 *
 * Cada detector compara as leituras com a posição do aparelho no momento em que
 * o comando soou (`base`), então funciona com o tablet deitado ou em pé, em
 * qualquer rotação. Os detectores só ficam ativos para a ação pedida: movimento
 * nunca gera erro, só acerto.
 */
export type Vec = [number, number, number];
export type MotionAction = 'drink' | 'cradle' | 'answer' | 'saw';

export interface MotionSample {
  /** ms */
  t: number;
  /** Direção da gravidade, vetor unitário no referencial do aparelho. */
  grav: Vec;
  /** Aceleração linear (sem gravidade), m/s². */
  lin: Vec;
}

export interface DetectorState {
  progress: number;
  done: boolean;
}

export interface Detector {
  feed(s: MotionSample): DetectorState;
}

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const norm = (v: Vec): Vec => {
  const m = Math.hypot(...v) || 1;
  return [v[0] / m, v[1] / m, v[2] / m];
};
const deg = (rad: number) => (rad * 180) / Math.PI;
const angleBetween = (a: Vec, b: Vec) => deg(Math.acos(Math.max(-1, Math.min(1, dot(norm(a), norm(b))))));

// Limiares (ajustáveis após calibração com traços reais do tablet)
export const TILT_DEG = 40;
export const HOLD_MS = 200;
export const ROCK_OUT_DEG = 15;
export const ROCK_IN_DEG = 8;
export const ROCK_CYCLES = 2;
export const SAW_START = 4; // m/s² para definir o eixo da serra
export const SAW_PEAK = 3.5; // m/s² para contar um vai/vem
export const SAW_REVERSALS = 4;
export const SAW_WINDOW_MS = 1500;

/** Exige manter acima do limiar por HOLD_MS (evita disparar com tranco). */
function holdOver(threshold: number) {
  let since: number | null = null;
  return (t: number, value: number): DetectorState => {
    if (value >= threshold) since ??= t;
    else since = null;
    const done = since !== null && t - since >= HOLD_MS;
    return { progress: Math.min(1, value / threshold), done };
  };
}

/** Bebe!: inclinar o aparelho ≥ 40° (como virar um copo) e segurar. */
export class DrinkDetector implements Detector {
  private hold = holdOver(TILT_DEG);
  constructor(private base: Vec) {}
  feed(s: MotionSample) {
    return this.hold(s.t, angleBetween(this.base, s.grav));
  }
}

/**
 * Atende!: girar o aparelho de lado no próprio plano da tela (como um volante,
 * levando à orelha). Mede o giro da gravidade projetada no plano da tela.
 */
export class AnswerDetector implements Detector {
  private hold = holdOver(TILT_DEG);
  constructor(private base: Vec) {}
  feed(s: MotionSample) {
    const b = [this.base[0], this.base[1]];
    const c = [s.grav[0], s.grav[1]];
    const mb = Math.hypot(b[0], b[1]);
    const mc = Math.hypot(c[0], c[1]);
    // tablet quase deitado: o giro no plano não é mensurável pelo acelerômetro
    if (mb < 0.4 || mc < 0.4) return this.hold(s.t, 0);
    const cos = (b[0] * c[0] + b[1] * c[1]) / (mb * mc);
    return this.hold(s.t, deg(Math.acos(Math.max(-1, Math.min(1, cos)))));
  }
}

/** Nina!: balançar devagar — inclinar ≥ 15° e voltar ≤ 8°, duas vezes. */
export class CradleDetector implements Detector {
  private out = false;
  private cycles = 0;
  constructor(private base: Vec) {}
  feed(s: MotionSample) {
    const a = angleBetween(this.base, s.grav);
    if (!this.out && a >= ROCK_OUT_DEG) this.out = true;
    else if (this.out && a <= ROCK_IN_DEG) {
      this.out = false;
      this.cycles++;
    }
    return {
      progress: Math.min(1, (this.cycles + (this.out ? 0.5 : 0)) / ROCK_CYCLES),
      done: this.cycles >= ROCK_CYCLES,
    };
  }
}

/** Serra!: vai e vem rápido em linha — 4 trocas de sentido fortes em até 1,5 s. */
export class SawDetector implements Detector {
  private axis: Vec | null = null;
  private lastSign = 0;
  private reversals: number[] = [];
  feed(s: MotionSample) {
    if (!this.axis && Math.hypot(...s.lin) >= SAW_START) this.axis = norm(s.lin);
    if (this.axis) {
      const p = dot(s.lin, this.axis);
      if (Math.abs(p) >= SAW_PEAK) {
        const sign = Math.sign(p);
        if (this.lastSign && sign !== this.lastSign) this.reversals.push(s.t);
        this.lastSign = sign;
        this.reversals = this.reversals.filter((t) => s.t - t <= SAW_WINDOW_MS);
      }
    }
    return {
      progress: Math.min(1, this.reversals.length / SAW_REVERSALS),
      done: this.reversals.length >= SAW_REVERSALS,
    };
  }
}

export function createDetector(action: MotionAction, base: Vec): Detector {
  switch (action) {
    case 'drink':
      return new DrinkDetector(base);
    case 'answer':
      return new AnswerDetector(base);
    case 'cradle':
      return new CradleDetector(base);
    case 'saw':
      return new SawDetector();
  }
}

/**
 * Lê o `devicemotion` do navegador, separa gravidade (passa-baixa) da aceleração
 * linear e alimenta o detector armado.
 */
export class MotionTracker {
  available = false;
  private grav: Vec | null = null;
  private lastT = 0;
  private detector: Detector | null = null;
  private onProgress: ((p: number) => void) | null = null;
  private onDone: (() => void) | null = null;
  private listening = false;

  enable() {
    if (this.listening || typeof window === 'undefined') return;
    this.listening = true;
    window.addEventListener('devicemotion', this.handle);
  }

  disable() {
    this.disarm();
    if (!this.listening) return;
    this.listening = false;
    window.removeEventListener('devicemotion', this.handle);
  }

  arm(action: MotionAction, onProgress: (p: number) => void, onDone: () => void) {
    this.detector = this.grav ? createDetector(action, this.grav) : null;
    this.pendingAction = this.grav ? null : action;
    this.onProgress = onProgress;
    this.onDone = onDone;
  }

  /** Se ainda não havia leitura ao armar, cria o detector na primeira amostra. */
  private pendingAction: MotionAction | null = null;

  disarm() {
    this.detector = null;
    this.pendingAction = null;
    this.onProgress = this.onDone = null;
  }

  private handle = (e: DeviceMotionEvent) => {
    const g = e.accelerationIncludingGravity;
    if (!g || g.x === null || g.y === null || g.z === null) return;
    this.available = true;
    const raw: Vec = [g.x, g.y, g.z];
    const t = e.timeStamp;
    const dt = this.lastT ? Math.min(0.1, (t - this.lastT) / 1000) : 0.016;
    this.lastT = t;

    // passa-baixa (τ = 0,1 s) para estimar a gravidade
    const alpha = dt / (0.1 + dt);
    this.grav = this.grav
      ? [this.grav[0] + alpha * (raw[0] - this.grav[0]), this.grav[1] + alpha * (raw[1] - this.grav[1]), this.grav[2] + alpha * (raw[2] - this.grav[2])]
      : raw;

    const a = e.acceleration;
    const lin: Vec =
      a && a.x !== null && a.y !== null && a.z !== null
        ? [a.x, a.y, a.z]
        : [raw[0] - this.grav[0], raw[1] - this.grav[1], raw[2] - this.grav[2]];

    if (this.pendingAction) {
      this.detector = createDetector(this.pendingAction, this.grav);
      this.pendingAction = null;
    }
    if (!this.detector) return;
    const st = this.detector.feed({ t, grav: norm(this.grav), lin });
    this.onProgress?.(st.progress);
    if (st.done) {
      const done = this.onDone;
      this.disarm();
      done?.();
    }
  };
}
