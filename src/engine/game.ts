import { Action, CLASSIC_POOL, nextAction } from './actions';

/**
 * Máquina de estados rítmica, sem dependência de navegador.
 * Todos os tempos são em segundos no relógio de áudio (AudioContext.currentTime).
 */
export interface GameConfig {
  startBpm: number;
  bpmStep: number;
  hitsPerStep: number;
  maxBpm: number;
  /** Janela de resposta, em batidas (convertida para segundos no BPM atual). */
  windowBeats: number;
  countInBeats: number;
  /** Folga mínima (em batidas) entre um acerto e o próximo comando. */
  minGapBeats: number;
  /** Ações ativas: fixas ou em função da pontuação (modo Ação). */
  pool: Action[] | ((score: number) => Action[]);
  /** Batidas extras de prazo para ações mais lentas (movimento). */
  extraBeats?: Partial<Record<Action, number>>;
}

export const KIDS_CONFIG: GameConfig = {
  startBpm: 85,
  bpmStep: 5,
  hitsPerStep: 5,
  maxBpm: 140,
  windowBeats: 3,
  countInBeats: 4,
  minGapBeats: 0.5,
  pool: CLASSIC_POOL,
  extraBeats: { drink: 2, cradle: 2, answer: 2, saw: 2, comb: 1, shout: 1 },
};

export type FailReason = 'wrong' | 'timeout' | 'early';

export type GameEvent =
  | { type: 'beat'; time: number; index: number; spb: number }
  | { type: 'command'; time: number; action: Action }
  | { type: 'hit'; time: number; action: Action; reaction: number }
  | { type: 'speedup'; time: number; bpm: number }
  | { type: 'fail'; time: number; reason: FailReason; expected?: Action; got?: Action };

export type Status = 'countin' | 'playing' | 'over';

interface Pending {
  action: Action;
  time: number;
  deadline: number;
}

export class Game {
  status: Status = 'countin';
  score = 0;
  bpm: number;
  private beatIndex = 0;
  private nextBeatTime = 0;
  private pending: Pending | null = null;
  private lastHit = -Infinity;
  private history: Action[] = [];
  /** Ações já pedidas ao menos uma vez nesta partida. */
  private introduced = new Set<Action>();

  constructor(
    private cfg: GameConfig = KIDS_CONFIG,
    private rng: () => number = Math.random,
  ) {
    this.bpm = cfg.startBpm;
  }

  get spb() {
    return 60 / this.bpm;
  }

  get pool(): Action[] {
    const p = this.cfg.pool;
    return typeof p === 'function' ? p(this.score) : p;
  }

  start(t: number) {
    this.nextBeatTime = t;
  }

  /** Agenda batidas/comandos até `horizon` e verifica estouro de tempo em `now`. */
  advance(now: number, horizon: number): GameEvent[] {
    if (this.status === 'over') return [];
    const out: GameEvent[] = [];

    if (this.pending && now > this.pending.deadline) {
      this.status = 'over';
      out.push({ type: 'fail', time: this.pending.deadline, reason: 'timeout', expected: this.pending.action });
      return out;
    }

    while (this.nextBeatTime < horizon) {
      const time = this.nextBeatTime;
      out.push({ type: 'beat', time, index: this.beatIndex, spb: this.spb });

      const ready =
        !this.pending &&
        this.beatIndex >= this.cfg.countInBeats &&
        time >= this.lastHit + this.cfg.minGapBeats * this.spb;
      if (ready) {
        const pool = this.pool;
        // Toda ação nova é pedida assim que aparece (ensina a peça); depois, sorteio.
        const action = pool.find((a) => !this.introduced.has(a)) ?? nextAction(this.history, pool, this.rng);
        this.introduced.add(action);
        this.history.push(action);
        const beats = this.cfg.windowBeats + (this.cfg.extraBeats?.[action] ?? 0);
        this.pending = { action, time, deadline: time + beats * this.spb };
        this.status = 'playing';
        out.push({ type: 'command', time, action });
      }

      this.beatIndex++;
      this.nextBeatTime += this.spb;
    }
    return out;
  }

  input(action: Action, t: number): GameEvent[] {
    if (this.status !== 'playing') return []; // ignora toques na contagem/fim
    const p = this.pending;
    if (!p || t < p.time) {
      this.status = 'over';
      return [{ type: 'fail', time: t, reason: 'early', expected: p?.action, got: action }];
    }
    if (action !== p.action) {
      this.status = 'over';
      return [{ type: 'fail', time: t, reason: 'wrong', expected: p.action, got: action }];
    }
    this.score++;
    this.pending = null;
    this.lastHit = t;
    const out: GameEvent[] = [{ type: 'hit', time: t, action, reaction: t - p.time }];
    if (this.score % this.cfg.hitsPerStep === 0 && this.bpm < this.cfg.maxBpm) {
      this.bpm = Math.min(this.cfg.maxBpm, this.bpm + this.cfg.bpmStep);
      out.push({ type: 'speedup', time: t, bpm: this.bpm });
    }
    return out;
  }
}
