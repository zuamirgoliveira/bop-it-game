import { Action, ALL_ACTIONS, CLASSIC_POOL, actionModePool, createUnlockOrder, isMotion } from './actions';
import { MotionTracker } from './motion';
import { MicMeter } from './mic';
import { loadVoices } from './voices';
import { AudioEngine } from './audio';
import { ACTION_CONFIG, CLASSIC_CONFIG, FailReason, Game, GameEvent, KIDS_CONFIG } from './game';
import { getBest, setBest, getSettings } from './storage';

export type Mode = 'vox' | 'beat' | 'acao';

export interface Snapshot {
  status: 'idle' | 'countin' | 'playing' | 'over';
  mode: Mode;
  score: number;
  bpm: number;
  command: Action | null;
  /** Peças visíveis na tela. */
  pool: Action[];
  /** Incrementa a cada novo comando (para reiniciar animações). */
  commandId: number;
  lastHit: Action | null;
  hitId: number;
  fail: { reason: FailReason; expected?: Action; got?: Action } | null;
  best: number;
  newRecord: boolean;
  /** Progresso (0–1) do gesto de movimento em andamento. */
  motionProgress: number;
  /** O aparelho entrega dados de movimento? (senão, cartões viram botões) */
  motionAvailable: boolean;
  /** Microfone permitido para o Grita!? (senão, o cartão vira botão) */
  micAvailable: boolean;
}

const TICK_MS = 25;
const LOOKAHEAD = 0.12;

/**
 * Ponte entre o motor (relógio de áudio) e o React.
 * O React só lê snapshots via subscribe/getSnapshot (useSyncExternalStore).
 */
export class Runner {
  audio: AudioEngine | null = null;
  private game: Game | null = null;
  private timer: number | undefined;
  /** Eventos visuais esperando seu horário de áudio para aparecer na tela. */
  private visual: GameEvent[] = [];
  private listeners = new Set<() => void>();
  private wakeLock: WakeLockSentinel | null = null;
  snap: Snapshot = {
    status: 'idle', mode: 'vox', score: 0, bpm: KIDS_CONFIG.startBpm, command: null, pool: CLASSIC_POOL, commandId: 0,
    lastHit: null, hitId: 0, fail: null, best: 0, newRecord: false,
    motionProgress: 0, motionAvailable: false, micAvailable: false,
  };
  private motion = new MotionTracker();
  private mic = new MicMeter();

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getSnapshot = () => this.snap;
  private set(p: Partial<Snapshot>) {
    this.snap = { ...this.snap, ...p };
    this.listeners.forEach((l) => l());
  }

  private voicesLoaded = false;

  /** Cria/desbloqueia o áudio e carrega as vozes gravadas (1ª vez). Chamar dentro de um toque. */
  async ensureAudio() {
    this.audio ??= new AudioEngine();
    await this.audio.unlock();
    if (!this.voicesLoaded) {
      this.voicesLoaded = true;
      Object.assign(this.audio.voices, await loadVoices(this.audio.ctx, ALL_ACTIONS));
    }
    return this.audio;
  }

  /** Chamar dentro do handler de clique do botão Jogar. */
  async start(mode: Mode) {
    await this.ensureAudio();
    this.audio!.setMuted(getSettings().muted);
    this.requestWakeLock();

    this.stopTimer();
    // modo Ação: ordem de liberação nova a cada partida (fáceis primeiro)
    const order = createUnlockOrder();
    this.game = new Game(
      mode === 'acao' ? { ...ACTION_CONFIG, pool: (score) => actionModePool(score, order) } : CLASSIC_CONFIG,
    );
    this.game.start(this.audio!.now + 0.15);
    this.visual = [];
    this.set({
      status: 'countin', mode, score: 0, bpm: this.game.bpm, command: null, pool: this.game.pool,
      lastHit: null, fail: null, best: getBest(mode), newRecord: false,
    });
    if (mode === 'acao') {
      this.motion.enable();
      // pede o microfone já no início, para o aviso não aparecer no meio da partida
      this.mic.requestPermission().then(() => this.set({ micAvailable: this.mic.available }));
    } else this.motion.disable();
    this.timer = window.setInterval(this.tick, TICK_MS);
  }

  stop() {
    this.stopTimer();
    this.motion.disable();
    this.mic.disarm();
    this.wakeLock?.release().catch(() => {});
    this.wakeLock = null;
    this.set({ status: 'idle', command: null });
  }

  /** Tempo de áudio "ouvido" agora, descontando a latência e a calibração. */
  private heardNow() {
    const a = this.audio!;
    return a.now - a.outputLatency - getSettings().latencyMs / 1000;
  }

  private tick = () => {
    const a = this.audio!;
    const g = this.game!;
    const events = g.advance(this.heardNow(), a.now + LOOKAHEAD);
    for (const e of events) this.schedule(e);
    this.flushVisual();
  };

  private schedule(e: GameEvent) {
    const a = this.audio!;
    switch (e.type) {
      case 'beat':
        a.beat(e.time, e.index, e.spb, e.index < KIDS_CONFIG.countInBeats);
        break;
      case 'command':
        if (this.snap.mode === 'beat') a.actionSfx(e.action, e.time);
        else a.voice(e.action, e.time);
        break;
      case 'fail':
        this.handleFail(e);
        return;
    }
    this.visual.push(e);
  }

  private flushVisual() {
    const heard = this.heardNow();
    const due = this.visual.filter((e) => e.time <= heard);
    if (!due.length) return;
    this.visual = this.visual.filter((e) => e.time > heard);
    for (const e of due) {
      if (e.type === 'command') {
        this.set({
          status: 'playing', command: e.action, commandId: this.snap.commandId + 1,
          motionProgress: 0, motionAvailable: this.motion.available,
        });
        if (isMotion(e.action)) this.armMotion(e.action);
        if (e.action === 'shout') this.armMic();
      }
    }
  }

  /** Arma o detector só para a ação pedida: movimento nunca causa erro. */
  private armMotion(action: Parameters<MotionTracker['arm']>[0]) {
    let shown = 0;
    this.motion.arm(
      action,
      (p) => {
        // limita re-renderizações: só atualiza a cada 5% de progresso
        if (Math.abs(p - shown) >= 0.05 || p === 1) {
          shown = p;
          this.set({ motionProgress: p });
        }
      },
      () => this.input(action),
    );
  }

  // ---------- treino (tela Aprender): mesmos detectores, sem jogo ----------
  get motionAvailable() {
    return this.motion.available;
  }
  get micAvailable() {
    return this.mic.available;
  }

  /** Arma o detector de sensor/microfone para treinar uma ação, sem tempo nem erro. */
  async practice(action: Action, onProgress: (p: number) => void, onDone: () => void) {
    await this.ensureAudio();
    this.stopPractice();
    if (isMotion(action)) {
      this.motion.enable();
      this.motion.arm(action, onProgress, onDone);
    } else if (action === 'shout') {
      await this.mic.requestPermission();
      this.mic.arm(this.audio!.ctx, onProgress, onDone);
    }
  }

  stopPractice() {
    this.motion.disarm();
    this.mic.disarm();
  }

  endPractice() {
    this.stopPractice();
    this.motion.disable();
  }

  private armMic() {
    let shown = 0;
    this.mic.arm(
      this.audio!.ctx,
      (p) => {
        if (Math.abs(p - shown) >= 0.05 || p === 1) {
          shown = p;
          this.set({ motionProgress: p });
        }
      },
      () => this.input('shout'),
    );
  }

  input(action: Action) {
    if (!this.game || !this.audio || this.snap.status === 'over' || this.snap.status === 'idle') return;
    const a = this.audio;
    navigator.vibrate?.(25);
    const events = this.game.input(action, this.heardNow());
    if (events.length) {
      this.motion.disarm();
      this.mic.disarm();
    }
    for (const e of events) {
      if (e.type === 'hit') {
        a.actionSfx(action, a.now, 0.7);
        this.set({
          score: this.game.score, command: null, pool: this.game.pool,
          lastHit: action, hitId: this.snap.hitId + 1,
        });
      } else if (e.type === 'speedup') {
        a.speedup(a.now + 0.15);
        this.set({ bpm: e.bpm });
      } else if (e.type === 'fail') {
        this.handleFail(e);
      }
    }
  }

  private handleFail(e: Extract<GameEvent, { type: 'fail' }>) {
    const a = this.audio!;
    this.stopTimer();
    this.motion.disarm();
    this.mic.disarm();
    a.fail(a.now);
    navigator.vibrate?.([80, 60, 200]);
    const score = this.game!.score;
    const newRecord = score > 0 && score > this.snap.best;
    if (newRecord) {
      setBest(this.snap.mode, score);
      a.fanfare(a.now + 0.9);
    }
    this.set({
      status: 'over', command: null, score,
      fail: { reason: e.reason, expected: e.expected, got: e.got },
      best: Math.max(score, this.snap.best), newRecord,
    });
    this.wakeLock?.release().catch(() => {});
    this.wakeLock = null;
  }

  private stopTimer() {
    if (this.timer !== undefined) clearInterval(this.timer);
    this.timer = undefined;
  }

  private async requestWakeLock() {
    try {
      this.wakeLock = await navigator.wakeLock?.request('screen');
    } catch {
      /* sem suporte: segue sem */
    }
  }
}

export const runner = new Runner();
