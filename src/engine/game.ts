import { Action, CLASSIC_POOL, CommandBag } from './actions';

/** Peso da novidade: nos N comandos após liberar uma ação, chance extra de pedi-la. */
export const BOOST_COMMANDS = 10;
export const BOOST_CHANCE = 0.3;
/** Ação recém-liberada: os primeiros N pedidos dela ganham prazo extra (aprender sem pressa). */
export const NEW_ACTION_REQUESTS = 3;
export const NEW_ACTION_EXTRA_BEATS = 2;
/** Predefinição Desafio: prazo extra do 1º comando depois que as peças trocam de lugar (dá para achar a peça no lugar novo). */
export const SHUFFLE_EXTRA_BEATS = 1;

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
  /**
   * Modo Passa!: depois de N batidas de jogo (sorteado entre min e max; a
   * contagem de entrada não conta), em vez de um comando o jogo emite `pass`
   * no próximo tempo 1 livre e pausa ali mesmo (a batida do `pass` é a última). Por batidas, e não
   * por acertos, a vez dura mais ou menos o mesmo tempo a partida inteira.
   */
  passEveryBeats?: [number, number];
  /**
   * Minidesafio do Aprender: as peças já foram ensinadas, então o sorteio sai direto do
   * saco embaralhado, sem pedir cada peça nova na ordem (nem dar a ela prazo de novidade).
   */
  skipIntro?: boolean;
}

/** Batidas por compasso (o "Passa!" sai sempre no tempo 1). */
export const BEATS_PER_BAR = 4;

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

/** Ação: acelera a cada 10 acertos, para a velocidade crescer junto com as peças (teto aos 110 pontos). */
export const ACTION_CONFIG: GameConfig = { ...KIDS_CONFIG, hitsPerStep: 10 };

/** Clássico: depois dos 140 BPM, a janela encolhe de 3 para 2,5 batidas aos poucos. */
export const CLASSIC_CONFIG: GameConfig = { ...KIDS_CONFIG, minWindowBeats: 2.5, windowStep: 0.1 };

export type FailReason = 'wrong' | 'timeout' | 'early';

export type GameEvent =
  /** `count`: na contagem de entrada, quantas batidas faltam contando esta (4, 3, 2, 1); fora dela, 0. */
  | { type: 'beat'; time: number; index: number; spb: number; countin: boolean; count: number }
  | { type: 'pass'; time: number }
  /** `deadline`: até quando a resposta vale (para a barra de prazo na tela). */
  | { type: 'command'; time: number; action: Action; deadline: number }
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
  /** Batida em que termina a contagem de entrada atual (muda a cada retomada). */
  private countInEnd: number;
  /** Pausado (Passa!): não agenda batidas a partir de `stopBeat`. */
  private paused = false;
  private stopBeat = Infinity;
  /** Tempo (áudio) em que a última batida antes da pausa termina. */
  pauseEnd = 0;
  private beatsSincePass = 0;
  private passTarget = Infinity;
  /** Prazo extra do jogador da vez (ajuda/handicap), em batidas. */
  private turnExtra = 0;
  /** Toque antes de ouvir o comando: ignorado (ajuda do perfil) em vez de erro. */
  private ignoreEarly = false;
  /** Peças que o jogador da vez ainda não acertou nenhuma vez: ganham o prazo de peça nova. */
  private learning = new Set<Action>();
  /** Prazo extra (batidas) só do próximo comando. */
  private nextExtra = 0;

  constructor(
    private cfg: GameConfig = KIDS_CONFIG,
    private rng: () => number = Math.random,
  ) {
    this.bpm = cfg.startBpm;
    this.windowBeats = cfg.windowBeats;
    this.countInEnd = cfg.countInBeats;
    this.passTarget = this.drawPass();
    this.bag = new CommandBag(rng);
    if (cfg.skipIntro) for (const a of this.pool) this.introduced.add(a);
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

  private drawPass() {
    const r = this.cfg.passEveryBeats;
    if (!r) return Infinity;
    return r[0] + Math.floor(this.rng() * (r[1] - r[0] + 1));
  }

  /** Está parado esperando o próximo jogador (Passa!)? */
  get isPaused() {
    return this.paused;
  }

  /** Para de agendar batidas já (troca de jogador depois de um erro, no Passa!). */
  handoff() {
    this.pending = null;
    this.paused = true;
    this.stopBeat = this.beatIndex;
    this.pauseEnd = this.nextBeatTime;
    this.status = 'countin';
  }

  /** Retoma em `t` com nova contagem de entrada, no mesmo BPM. */
  resume(t: number) {
    this.paused = false;
    this.stopBeat = Infinity;
    this.nextBeatTime = t;
    // recomeça num compasso inteiro: a contagem e o "Passa!" caem no tempo 1
    this.beatIndex = Math.ceil(this.beatIndex / BEATS_PER_BAR) * BEATS_PER_BAR;
    this.countInEnd = this.beatIndex + this.cfg.countInBeats;
    this.lastHit = -Infinity;
    this.status = 'countin';
  }

  /** Prazo extra (batidas) em todos os comandos do jogador da vez. */
  setTurnExtraBeats(beats: number) {
    this.turnExtra = beats;
  }

  /** Peças que o jogador da vez ainda não sabe (nunca acertou): o pedido delas ganha `NEW_ACTION_EXTRA_BEATS`. */
  setLearning(actions: Iterable<Action>) {
    this.learning = new Set(actions);
  }

  /** O próximo comando, só ele, ganha `beats` de prazo a mais (as peças acabaram de trocar de lugar). */
  extendNext(beats: number) {
    this.nextExtra = beats;
  }

  /**
   * Dificuldade elástica: depois de um erro que não encerra a partida (vidas, sem fim),
   * a velocidade volta um degrau, sem ficar abaixo da do começo. Diz se baixou.
   */
  slowDown() {
    if (this.bpm <= this.cfg.startBpm) return false;
    this.bpm = Math.max(this.cfg.startBpm, this.bpm - this.cfg.bpmStep);
    return true;
  }

  /** Toque antes de ouvir o comando: com `true`, não conta (nem acerto, nem erro). */
  setIgnoreEarly(on: boolean) {
    this.ignoreEarly = on;
  }

  /** Agenda batidas/comandos até `horizon` e verifica estouro de tempo em `now`. */
  advance(now: number, horizon: number): GameEvent[] {
    if (this.status === 'over') return [];
    if (this.paused && this.beatIndex >= this.stopBeat) return [];
    const out: GameEvent[] = [];

    if (this.pending && now > this.pending.deadline) {
      this.status = 'over';
      out.push({ type: 'fail', time: this.pending.deadline, reason: 'timeout', expected: this.pending.action });
      return out;
    }

    while (this.nextBeatTime < horizon && this.beatIndex < this.stopBeat) {
      const time = this.nextBeatTime;
      const countin = this.beatIndex < this.countInEnd;
      const count = countin ? this.countInEnd - this.beatIndex : 0;
      out.push({ type: 'beat', time, index: this.beatIndex, spb: this.spb, countin, count });

      const ready =
        !this.paused &&
        !this.pending &&
        !countin &&
        time >= this.lastHit + this.cfg.minGapBeats * this.spb;
      if (!countin && !this.paused) this.beatsSincePass++;
      const passDue = this.beatsSincePass > this.passTarget;
      if (ready && passDue) {
        // só no tempo 1: a música para ali mesmo, junto com a voz e o aviso na tela
        if (this.beatIndex % BEATS_PER_BAR === 0) {
          this.paused = true;
          this.status = 'countin'; // toques ignorados até a retomada
          this.stopBeat = this.beatIndex + 1; // esta batida é a última
          this.pauseEnd = time + this.spb;
          this.beatsSincePass = 0;
          this.passTarget = this.drawPass();
          out.push({ type: 'pass', time });
        }
      } else if (ready) {
        const action = this.pickAction();
        this.history.push(action);
        let beats = this.windowBeats + (this.cfg.extraBeats?.[action] ?? 0) + this.turnExtra;
        // peça recém-liberada, ou que quem joga ainda não sabe: prazo de peça nova (sem somar os dois)
        const left = this.newcomer.get(action) ?? 0;
        if (left > 0) this.newcomer.set(action, left - 1);
        if (left > 0 || this.learning.has(action)) beats += NEW_ACTION_EXTRA_BEATS;
        beats += this.nextExtra;
        this.nextExtra = 0;
        this.pending = { action, time, deadline: time + beats * this.spb };
        this.status = 'playing';
        out.push({ type: 'command', time, action, deadline: this.pending.deadline });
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
      if (this.ignoreEarly) return [];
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
