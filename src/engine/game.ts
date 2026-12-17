import { Action, CLASSIC_POOL, CommandBag } from './actions';

/** Peso da novidade: nos N comandos após liberar uma ação, chance extra de pedi-la. */
export const BOOST_COMMANDS = 10;
export const BOOST_CHANCE = 0.3;
/** Ação recém-liberada: os primeiros N pedidos dela ganham prazo extra (aprender sem pressa). */
export const NEW_ACTION_REQUESTS = 3;
export const NEW_ACTION_EXTRA_BEATS = 2;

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
  /**
   * Desafio depois do teto de BPM: a cada `hitsPerStep` acertos no teto, a
   * janela encolhe `windowStep` batidas, até este mínimo. Ausente = janela fixa.
   */
  minWindowBeats?: number;
  windowStep?: number;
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
  extraBeats: { drink: 2, cradle: 2, answer: 2, saw: 2, scrub: 1, shout: 1 },
};

/** Clássico: depois dos 140 BPM, a janela encolhe de 3 para 2,5 batidas aos poucos. */
/** Ação: acelera a cada 10 acertos, para a velocidade crescer junto com as peças (teto aos 110 pontos). */
export const ACTION_CONFIG: GameConfig = { ...KIDS_CONFIG, hitsPerStep: 10 };

export const CLASSIC_CONFIG: GameConfig = { ...KIDS_CONFIG, minWindowBeats: 2.5, windowStep: 0.1 };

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
  /** Janela atual em batidas (encolhe no desafio pós-teto). */
  windowBeats: number;
  private beatIndex = 0;
  private nextBeatTime = 0;
  private pending: Pending | null = null;
  private lastHit = -Infinity;
  private history: Action[] = [];
  /** Ações já pedidas ao menos uma vez nesta partida. */
  private introduced = new Set<Action>();
  private bag: CommandBag;
  /** Ação recém-liberada com chance extra, e quantos comandos ainda dura. */
  private boost: { action: Action; left: number } | null = null;
  /** Pedidos com prazo extra que ainda restam a cada ação recém-liberada. */
  private newcomer = new Map<Action, number>();

  constructor(
    private cfg: GameConfig = KIDS_CONFIG,
    private rng: () => number = Math.random,
  ) {
    this.bpm = cfg.startBpm;
    this.windowBeats = cfg.windowBeats;
    this.bag = new CommandBag(rng);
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
        const action = this.pickAction();
        this.history.push(action);
        let beats = this.windowBeats + (this.cfg.extraBeats?.[action] ?? 0);
        const left = this.newcomer.get(action) ?? 0;
        if (left > 0) {
          beats += NEW_ACTION_EXTRA_BEATS;
          this.newcomer.set(action, left - 1);
        }
        this.pending = { action, time, deadline: time + beats * this.spb };
        this.status = 'playing';
        out.push({ type: 'command', time, action });
      }

      this.beatIndex++;
      this.nextBeatTime += this.spb;
    }
    return out;
  }

  /**
   * 1. Ação nova é pedida assim que liberada (ensina a peça).
   * 2. Nos 10 comandos seguintes, 30% de chance de pedi-la de novo (fixa o gesto).
   * 3. Fora isso, saco embaralhado: todas saem antes de repetir, nunca 2× seguidas.
   */
  private pickAction(): Action {
    const pool = this.pool;
    const last = this.history.at(-1);

    const fresh = pool.find((a) => !this.introduced.has(a));
    if (fresh) {
      this.introduced.add(fresh);
      this.bag.reset(); // sobras do saco antigo não podem atrasar a novidade
      // as 3 primeiras (início da partida) não ganham reforço
      if (this.history.length >= CLASSIC_POOL.length) {
        this.boost = { action: fresh, left: BOOST_COMMANDS };
        this.newcomer.set(fresh, NEW_ACTION_REQUESTS);
      }
      return fresh;
    }

    if (this.boost && this.boost.left-- > 0) {
      const b = this.boost.action;
      // é uma aparição extra: não tira do saco (senão só adiantaria a ação)
      if (b !== last && pool.includes(b) && this.rng() < BOOST_CHANCE) return b;
    } else this.boost = null;

    return this.bag.next(pool, last);
  }

  input(action: Action, t: number): GameEvent[] {
    if (this.status !== 'playing') return []; // ignora toques na contagem/fim
    const p = this.pending;
    // peça ainda não liberada (modo Ação): toque ignorado, não é erro
    if (!this.pool.includes(action)) return [];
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
    if (this.score % this.cfg.hitsPerStep === 0) {
      if (this.bpm < this.cfg.maxBpm) {
        this.bpm = Math.min(this.cfg.maxBpm, this.bpm + this.cfg.bpmStep);
        out.push({ type: 'speedup', time: t, bpm: this.bpm });
      } else if (this.cfg.minWindowBeats !== undefined && this.windowBeats > this.cfg.minWindowBeats) {
        // no teto: encurta a janela (arredonda para evitar 2.9000000001)
        const next = this.windowBeats - (this.cfg.windowStep ?? 0.1);
        this.windowBeats = Math.max(this.cfg.minWindowBeats, Math.round(next * 100) / 100);
        out.push({ type: 'speedup', time: t, bpm: this.bpm });
      }
    }
    return out;
  }
}
