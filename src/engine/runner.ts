import {
  ALL_ACTIONS, Action, CLASSIC_POOL, SHUFFLE_EVERY, VOICE_KEYS, actionModePool, createUnlockOrder, isMotion, shuffleBoard,
  touchIgnored, type VoiceKey,
} from './actions';
import { HELP, Player, Profile, activeProfile, addLearned, loadLearned } from './players';
import { DRILL_BPM, DRILL_HITS, groupById } from './lessons';
import { PassSession, RelaySession } from './session';
import { coopExtraBeats, coopKeys, coopSides, coopTuning, createCoopOrder, sideOf, type Side, type Sides } from './coop';
import type { Keys } from './keys';
import { MotionTracker } from './motion';
import { MicMeter } from './mic';
import { loadNames, loadVoices } from './voices';
import { helpsOf, recordFail, recordGame, recordHit } from './stats';
import { AudioEngine, soundMix } from './audio';
import {
  ACTION_CONFIG, BEATS_PER_BAR, CLASSIC_CONFIG, FailReason, Game, GameConfig, GameEvent, KIDS_CONFIG, NEW_ACTION_REQUESTS,
  SHUFFLE_EXTRA_BEATS,
} from './game';
import { Errors, Glow, LIVES, applyTuning, tuningOf, unlockOrderFor } from './tuning';
import { getBest, setBest, getSettings } from './storage';
import { passedRecord, praiseFor } from './cheer';
import { STREAK_STICKERS, type StickerId, award, hitStickers, loadStickers, passStickers, speedStickers } from './album';

export type Mode = 'vox' | 'beat' | 'acao' | 'passa' | 'revez' | 'coop';
/** Conjunto de peças usado no Passa! e no Revezamento. */
export type PieceSet = 'vox' | 'acao';

/** Passa!: depois de 24 a 32 batidas de jogo (sorteado), o tablet troca de mão. */
export const PASS_EVERY_BEATS: [number, number] = [24, 32];
/** "Pronto!" só aceita toque depois disto (evita o toque de quem entrega o tablet). */
export const READY_DELAY_MS = 800;
/**
 * Depois de um erro, a tela mostra a peça certa ("Era esta!") por este tempo
 * antes do cartão de fim ou de passagem.
 */
export const FAIL_REVEAL_MS = 1200;
/** Depois da revelação do erro, tempo para ver quem saiu antes de liberar o "Pronto!". */
const OUT_DELAY_MS = 1500;
/** Erro que não encerra (vidas, sem fim): depois da revelação, o "Ops!" fica mais isto antes da contagem. */
export const OOPS_MS = 800;
/** Sem fim: depois de tantos erros por tempo seguidos (ninguém jogando), a partida pausa sozinha. */
export const IDLE_PAUSE_MISSES = 3;

/**
 * Estado dos modos de um tablet só, com o cartão da vez e o pódio: o Passa! e o Revezamento
 * (cada um joga uma partida inteira, na sua vez; os pontos de cada um ficam em `hits`).
 */
export interface PassView {
  kind: 'passa' | 'revez';
  players: Player[];
  /** Quem está (ou vai ficar) com o tablet. */
  current: string;
  hits: Record<string, number>;
  wins: Record<string, number>;
  out: string[];
  round: number;
  duel: boolean;
  /** Por que a tela de passagem apareceu (`turn`: a vez de alguém acabou, no Revezamento). */
  reason: 'start' | 'pass' | 'out' | 'round' | 'turn' | null;
  /** Quem acabou de sair (3–4) ou perder a rodada (2); no Revezamento, quem acabou de jogar. */
  loser?: string;
  winner?: string;
  /** Classificação final (ids), só no fim da partida. */
  ranking?: string[];
  /** Revezamento: o lugar de cada um no fim (empate divide o lugar). */
  places?: Record<string, number>;
  /** `performance.now()` a partir do qual o "Pronto!" aceita toque. */
  readyAt: number;
}

/** Figurinha ganha na partida: de quem (id do perfil; '' = sem perfil) e qual. */
export interface StickerGain {
  who: string;
  id: StickerId;
}

/** Minidesafio do Aprender: as peças de um grupo, devagar, até `goal` acertos sem erro. */
export interface DrillView {
  /** Grupo de lições (lessons.ts). */
  group: string;
  goal: number;
  /** Fez os `goal` acertos (status `over`, sem `fail`). */
  won: boolean;
}

/**
 * Cooperativo (coop.ts): as duas pessoas, as peças de cada lado (as 5 de cada uma, na ordem em
 * que entram) e as ajudas que cada metade da tela mostra. O lado 0 é o de baixo; o 1, o de cima.
 */
export interface CoopView {
  players: [Player, Player];
  sides: Sides;
  /** Um toque (toda peça do lado funciona com um toque) e a barra de prazo, de cada lado. */
  oneTap: [boolean, boolean];
  timeBar: [boolean, boolean];
}

/** O que o runner guarda do Cooperativo: as peças que cada um já sabe e as figurinhas que tem. */
interface CoopState {
  players: [Player, Player];
  sides: Sides;
  learned: [Set<Action>, Set<Action>];
  have: [Set<StickerId>, Set<StickerId>];
}

export interface Snapshot {
  /**
   * `paused`: pausa pedida (botão, Voltar, app em segundo plano), por cima da partida ou da passagem.
   * `oops`: errou, mas a partida segue (vidas, sem fim): mostra a peça certa e volta com contagem.
   */
  status: 'idle' | 'countin' | 'playing' | 'passing' | 'paused' | 'oops' | 'over';
  mode: Mode;
  /** Peças em jogo: no Passa! é o conjunto escolhido; nos outros, o próprio modo. */
  pieceSet: PieceSet;
  /** Estado do Passa! ou do Revezamento (null nos modos solo). */
  pass: PassView | null;
  score: number;
  bpm: number;
  /** Contagem de entrada na tela (4, 3, 2, 1); 0 fora dela. Muda quando a batida é ouvida. */
  count: number;
  /** Tempo do compasso que acabou de soar (0–3; -1 antes da primeira batida): os 4 pontos da batida. */
  beat: number;
  /** Barra de prazo embaixo do comando (ajuste de quem joga); o quanto falta vem de `deadlineLeft()`. */
  timeBar: boolean;
  /** Quem joga ainda não sabe a peça do comando (nunca a acertou): a mão animada mostra o gesto nela. */
  demo: boolean;
  /** Nível de velocidade: 1 no início, +1 a cada aceleração. */
  level: number;
  /** Incrementa a cada aceleração (para mostrar o "Mais rápido!"). */
  speedupId: number;
  command: Action | null;
  /** Peças em jogo (no Ação, as liberadas; as outras aparecem bloqueadas). */
  pool: Action[];
  /** Ação: a próxima peça a liberar (null quando não há mais, ou fora do Ação). */
  nextPiece: Action | null;
  /** Ação: a última peça liberada e um contador que muda a cada liberação ("Peça nova!"). */
  unlocked: Action | null;
  unlockId: number;
  /** Incrementa a cada novo comando (para reiniciar animações). */
  commandId: number;
  /** A peça do comando atual brilha? (ajuste "Peça pedida brilha" de quem joga) */
  glow: boolean;
  /** Vidas (ajuste "3 vidas"); null quando um erro encerra ou não há fim. */
  lives: { left: number; max: number } | null;
  /** Partida sem fim (modo Tranquilo): erro não encerra e não há recorde. */
  endless: boolean;
  /** Modo um toque de quem joga: toda peça funciona com um toque. */
  oneTap: boolean;
  /** Teclas e acionadores: as teclas escolhidas por quem joga (no Cooperativo, as dos dois, cada um no seu lado). */
  keys: Keys;
  /** Jogar sem olhar (adaptação de quem joga): o tabuleiro do Clássico vira três faixas, e o fim é falado. */
  blind: boolean;
  /** Ação: peças extras desligadas no perfil (não aparecem). */
  off: Action[];
  /**
   * Ordem das peças no tabuleiro depois que elas trocaram de lugar (predefinição Desafio, a
   * cada `SHUFFLE_EVERY` pontos); null = a ordem de sempre. `layoutId` muda a cada troca.
   */
  layout: Action[] | null;
  layoutId: number;
  lastHit: Action | null;
  hitId: number;
  /** Acertos seguidos, sem erro no meio (o elogio vem a cada 5: `praiseFor` em cheer.ts). */
  streak: number;
  /** O último elogio ("Boa!") e um contador que muda a cada elogio: a faixa fica um compasso. */
  praise: string | null;
  praiseId: number;
  /** Muda quando o placar passa o recorde guardado (modos solo, com recorde, sem o sem fim). */
  recordId: number;
  /** Figurinhas ganhas nesta partida (álbum, album.ts), para o cartão do fim. */
  stickers: StickerGain[];
  fail: { reason: FailReason; expected?: Action; got?: Action } | null;
  best: number;
  newRecord: boolean;
  /** O recorde novo é o primeiro (não havia recorde antes): o fim diz "Primeiro recorde!", não "Novo recorde!". */
  firstRecord: boolean;
  /** Progresso (0–1) do gesto de movimento em andamento. */
  motionProgress: number;
  /** O aparelho entrega dados de movimento? (senão, cartões viram botões) */
  motionAvailable: boolean;
  /** Microfone permitido para o Grita!? (senão, o cartão vira botão) */
  micAvailable: boolean;
  /** Minidesafio do Aprender em andamento ou no fim (null nas partidas). */
  drill: DrillView | null;
  /** Cooperativo (null nos outros modos). */
  coop: CoopView | null;
  /** Cooperativo: a peça tocada na vez do outro (não conta) e um contador, para o aviso na peça. */
  notYours: Action | null;
  notYoursId: number;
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
    status: 'idle', mode: 'vox', pieceSet: 'vox', pass: null, score: 0, bpm: KIDS_CONFIG.startBpm,
    count: 0, beat: -1, timeBar: true, demo: false, level: 1, speedupId: 0, command: null, pool: CLASSIC_POOL, nextPiece: null, unlocked: null, unlockId: 0,
    commandId: 0, glow: true, lives: null, endless: false, oneTap: false, keys: {}, blind: false, off: [], layout: null, layoutId: 0,
    lastHit: null, hitId: 0, streak: 0, praise: null, praiseId: 0, recordId: 0, stickers: [], fail: null, best: 0, newRecord: false, firstRecord: false,
    motionProgress: 0, motionAvailable: false, micAvailable: false, drill: null, coop: null, notYours: null, notYoursId: 0,
  };
  private session: PassSession | null = null;
  /** Revezamento: de quem é a vez e os pontos de cada um. */
  private relay: RelaySession | null = null;
  private lastRelay: { players: Player[]; set: PieceSet } | null = null;
  /** Recorde do grupo no Revezamento: só aparece no pódio (na vez de cada um, o placar não tem recorde). */
  private relayBest = 0;
  /** "Pronto!" do Revezamento já tocado (a partida da vez está começando): um segundo toque não recomeça. */
  private relayStarting = false;
  /** Cooperativo: os dois e as peças de cada um. */
  private coop: CoopState | null = null;
  private lastCoop: [Player, Player] | null = null;
  /** Ordem de liberação das peças da partida (só no Ação). */
  private order: Action[] | null = null;
  /** As peças trocam de lugar a cada `SHUFFLE_EVERY` pontos (predefinição Desafio, modos solo). */
  private shuffle = false;
  private lastPass: { players: Player[]; set: PieceSet } | null = null;
  /** De onde veio a pausa: a partida volta com contagem; a passagem volta como estava. */
  private pausedFrom: 'play' | 'passing' = 'play';
  private motion = new MotionTracker();
  private mic = new MicMeter();
  /** Brilho na peça pedida, de quem joga (ou da vez, no Passa!). */
  private glowMode: Glow = 'sempre';
  /** Quantas vezes cada ação já foi pedida na partida (brilho "só nas novas"). */
  private asked = new Map<Action, number>();
  /** Quando errar (modos solo; o Passa! tem regra própria). */
  private errors: Errors = 'acaba';
  private livesLeft = 0;
  /** Erros por tempo seguidos, sem acerto no meio (sem fim: pausa se ninguém joga). */
  private idleMisses = 0;
  private oopsTimer: number | undefined;
  /** Sem mexer o tablet (quem joga): sensores e microfone valem como indisponíveis. */
  private touchOnly = false;
  /** Comando na tela: quando soou e até quando vale (tempo de áudio), para a barra de prazo. */
  private cmdWindow: { start: number; end: number } | null = null;
  /** Quem está com o tablet ('' = sem perfil) e as peças que já acertou alguma vez. */
  private learnerId = '';
  private learned = new Set<Action>();
  /** As figurinhas de quem está com o tablet (para não ler o armazenamento a cada acerto). */
  private have = new Set<StickerId>();

  constructor() {
    if (typeof document === 'undefined') return;
    // app em segundo plano (ligação, notificação, botão de início): pausa
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
    });
    // saiu da tela cheia no meio da partida (no navegador, o 1º Voltar faz isso): pausa
    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement) this.pause();
    });
  }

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
  /** A partida em curso usa o microfone (o Grita! pode ser pedido): ele fica aberto até o fim ou a pausa. */
  private micInPlay = false;
  /** O microfone foi aceito na pré-permissão (ou nem foi perguntado). "Jogar de novo" repete a escolha. */
  private micWanted = true;

  /**
   * Som do jeito das configurações: mudo, volumes, som suave e velocidade da voz. Vale já
   * para o próximo som (a tela de configurações chama ao mudar algo).
   */
  applySound() {
    const s = getSettings();
    this.audio?.setMix(soundMix(s));
    this.audio?.setMuted(s.muted);
  }

  /** Jogar sem olhar: na contagem, tocar uma faixa faz o som da peça (para achar as faixas antes do 1º comando). */
  zoneSound(a: Action) {
    if (this.snap.status === 'countin' && this.audio) this.audio.actionSfx(a, this.audio.now, 0.7);
  }

  /**
   * Menus narrados (narrate.ts): lê o nome de um botão com a voz do Android; num botão de peça, a
   * gravação do comando, se houver e o áudio já estiver liberado. Pode vir fora de um toque (o
   * dedo ainda está no botão): o áudio é criado, mas só toca depois de liberado.
   */
  narrate(text: string, action: Action | null) {
    this.audio ??= new AudioEngine();
    this.applySound();
    const a = this.audio;
    if (action && a.voices[action] && a.ctx.state === 'running') a.voice(action, a.now + 0.02);
    else a.say(text);
  }

  /** Cria/desbloqueia o áudio e carrega as vozes gravadas (1ª vez). Chamar dentro de um toque. */
  async ensureAudio() {
    this.audio ??= new AudioEngine();
    this.applySound();
    await this.audio.unlock();
    if (!this.voicesLoaded) {
      this.voicesLoaded = true;
      Object.assign(this.audio.voices, await loadVoices(this.audio.ctx, VOICE_KEYS));
    }
    return this.audio;
  }

  /**
   * Apagar dados (wipe.ts): as gravações apagadas do IndexedDB saem também da memória do áudio,
   * para o jogo voltar à voz do tablet sem precisar reabrir.
   */
  forgetVoices() {
    const a = this.audio;
    if (!a) return;
    for (const k of Object.keys(a.voices)) delete a.voices[k as VoiceKey];
    for (const k of Object.keys(a.names)) delete a.names[k];
  }

  /**
   * Chamar dentro do handler de clique do botão Jogar. `mic: false`: a pessoa preferiu jogar
   * sem o microfone (pré-permissão); o Grita! vira botão de tocar.
   */
  async start(mode: Mode, o: { mic?: boolean } = {}) {
    this.micWanted = o.mic !== false;
    // "Como <nome> joga": velocidade, aceleração, erros e peças do perfil ativo (sem perfil, o Normal)
    const me = activeProfile();
    const tune = tuningOf(me);
    // modo Ação: ordem de liberação nova a cada partida (fáceis primeiro), sem as peças desligadas
    const order = unlockOrderFor(tune, createUnlockOrder);
    const base = mode === 'acao' ? { ...ACTION_CONFIG, pool: (score: number) => actionModePool(score, order) } : CLASSIC_CONFIG;
    const endless = tune.errors === 'sem-fim';
    await this.begin(me, new Game(applyTuning(base, tune)), {
      errors: tune.errors,
      shuffle: tune.shuffle && !tune.blind, // sem olhar, as peças ficam no lugar
      order: mode === 'acao' ? order : null,
      sensors: { motion: mode === 'acao', mic: mode === 'acao' && this.micWanted },
      snap: {
        mode, pieceSet: mode === 'acao' ? 'acao' : 'vox', best: endless ? 0 : getBest(mode), endless,
        off: mode === 'acao' ? tune.off : [], drill: null,
      },
    });
  }

  /**
   * Minidesafio do Aprender: as peças de um grupo, a 60 BPM, até 5 acertos seguidos. Um
   * erro encerra ("Quase!"); não há recorde. Chamar dentro do toque (libera o áudio).
   */
  async startDrill(groupId: string, o: { mic?: boolean } = {}) {
    const group = groupById(groupId);
    if (!group) return;
    this.micWanted = o.mic !== false;
    const me = activeProfile();
    const cfg: GameConfig = { ...KIDS_CONFIG, startBpm: DRILL_BPM, maxBpm: DRILL_BPM, pool: group.actions, skipIntro: true };
    await this.begin(me, new Game(cfg), {
      errors: 'acaba',
      shuffle: false,
      order: null,
      sensors: { motion: group.actions.some(isMotion), mic: group.actions.includes('shout') && this.micWanted },
      snap: {
        mode: 'vox', pieceSet: 'vox', best: 0, endless: false, off: [],
        drill: { group: group.id, goal: DRILL_HITS, won: false },
      },
    });
  }

  /**
   * Começa uma partida de uma pessoa (modos solo, minidesafio e a vez de cada um no Revezamento):
   * áudio, tela, ajudas de quem joga e contagem.
   */
  private async begin(
    me: Player | null,
    game: Game,
    o: {
      /** A vez de alguém no Revezamento (o resto da sessão continua). */
      relay?: boolean;
      /** Cooperativo: os dois jogam a mesma partida (`me` fica null). */
      coop?: CoopState;
      errors: Errors;
      /** As peças trocam de lugar a cada `SHUFFLE_EVERY` pontos (ajuste do perfil; nunca no minidesafio). */
      shuffle: boolean;
      /** Ordem de liberação (só no Ação). */
      order: Action[] | null;
      /** Sensores e microfone que as peças em jogo usam. */
      sensors: { motion: boolean; mic: boolean };
      snap: Pick<Snapshot, 'mode' | 'pieceSet' | 'best' | 'endless' | 'off' | 'drill'> & Partial<Pick<Snapshot, 'pass' | 'stickers' | 'coop'>>;
    },
  ) {
    await this.ensureAudio();
    this.requestWakeLock();
    this.lockOrientation();

    this.stopTimer();
    this.clearOops();
    this.order = o.order;
    this.shuffle = o.shuffle;
    this.game = game;
    this.coop = o.coop ?? null;
    if (this.coop) this.applyCoop();
    else this.applyTurn(me);
    this.asked.clear();
    this.errors = o.errors;
    this.livesLeft = o.errors === 'vidas' ? LIVES : 0;
    this.idleMisses = 0;
    // relatório: a partida e as ajudas ligadas (no Cooperativo, de cada um dos dois)
    for (const p of this.coop ? this.coop.players : [me]) recordGame(p?.id ?? '', helpsOf(p, o.errors));
    game.start(this.audio!.now + 0.15);
    this.visual = [];
    this.session = null;
    if (!o.relay) this.relay = null;
    this.set({
      status: 'countin', pass: null, score: 0, bpm: game.bpm,
      count: 0, beat: -1, level: 1, command: null, ...this.pieces(), layout: null,
      lastHit: null, streak: 0, stickers: [], fail: null, newRecord: false, firstRecord: false, coop: null, notYours: null,
      lives: this.livesLeft ? { left: this.livesLeft, max: LIVES } : null,
      ...o.snap,
    });
    // sem mexer o tablet: nem liga os sensores, nem pede o microfone
    this.enableSensors(o.sensors.motion && !this.touchOnly, o.sensors.mic && !this.touchOnly);
    this.timer = window.setInterval(this.tick, TICK_MS);
  }

  private enableSensors(motion: boolean, mic = motion) {
    if (motion) this.motion.enable();
    else this.motion.disable();
    // o microfone abre já, na contagem (o aviso do Android não aparece no meio da partida), e
    // fica aberto até o fim: abrir e fechar a cada Grita! cortava o som no Android (C3)
    this.micInPlay = mic;
    if (mic) this.holdMic();
    else this.mic.release();
  }

  /** Partida com o Grita!: abre o microfone (ou o mantém aberto) e atualiza os cartões. */
  private holdMic() {
    if (!this.micInPlay || !this.audio) return;
    this.mic.hold(this.audio.ctx).then(() => this.set(this.sensorFlags()));
  }

  /** Sensores que valem para quem joga agora (sem mexer o tablet = nenhum: os cartões viram botões). */
  private sensorFlags(): Pick<Snapshot, 'motionAvailable' | 'micAvailable'> {
    return {
      motionAvailable: this.motion.available && !this.touchOnly,
      // quem preferiu jogar sem o microfone (pré-permissão): o Grita! é botão mesmo se ele já foi aceito
      micAvailable: this.mic.available && !this.touchOnly && this.micWanted,
    };
  }

  /**
   * Ajudas de quem está jogando: Tempo extra, toque antes da hora e brilho. No Passa!,
   * valem na vez de cada um; a velocidade é a do grupo.
   */
  private applyTurn(p: Player | null) {
    const t = tuningOf(p);
    this.game!.setTurnExtraBeats(HELP[p?.help ?? 'nenhuma'].extraBeats);
    this.game!.setIgnoreEarly(t.earlyOk);
    this.glowMode = t.glow;
    this.touchOnly = t.touchOnly;
    this.learnerId = p?.id ?? '';
    this.learned = new Set(loadLearned(this.learnerId));
    this.have = new Set(loadStickers(this.learnerId));
    this.game!.setLearning(this.learning());
    // sem olhar, toda peça é de um toque (no Ação, as 15 continuam na grade)
    this.set({ oneTap: t.oneTap || t.blind, keys: t.keys, blind: t.blind, timeBar: t.timeBar, ...this.sensorFlags() });
  }

  /**
   * Cooperativo: o Tempo extra de cada um já está nas peças dele (`coopExtraBeats`); tocar antes
   * da hora não conta (criança pequena antecipa, e o modo não cria culpado); a peça pedida sempre
   * brilha (é o sinal de quem responde); sem sensores nem microfone. Um toque e a barra de prazo
   * valem por lado (`CoopView`).
   */
  private applyCoop() {
    const g = this.game!;
    g.setTurnExtraBeats(0);
    g.setIgnoreEarly(true);
    this.glowMode = 'sempre';
    this.touchOnly = true;
    this.coopFocus(0);
    g.setLearning(this.learning());
    const c = this.coop!;
    const keys = coopKeys(c.sides, [tuningOf(c.players[0]).keys, tuningOf(c.players[1]).keys]);
    this.set({ oneTap: false, keys, blind: false, timeBar: true, ...this.sensorFlags() });
  }

  /**
   * Cooperativo: quem responde agora (o dono da peça, ou o lado `side`). Os acertos, as peças
   * aprendidas, as figurinhas e o relatório vão para essa pessoa.
   */
  private coopFocus(of: Action | Side) {
    const c = this.coop!;
    const side = typeof of === 'number' ? of : sideOf(of, c.sides);
    this.learnerId = c.players[side].id;
    this.learned = c.learned[side];
    this.have = c.have[side];
  }

  /** Peças que quem vai responder ainda não sabe (a mão animada e o prazo de peça nova). */
  private learning(): Action[] {
    const c = this.coop;
    return ALL_ACTIONS.filter((a) => !(c ? c.learned[sideOf(a, c.sides)] : this.learned).has(a));
  }

  /**
   * Álbum: cola as figurinhas que `who` ainda não tem e as junta às da partida, que o cartão do
   * fim mostra. Nada se perde: figurinha colada fica para sempre.
   */
  private give(ids: StickerId[], who = this.learnerId) {
    const mine = who === this.learnerId;
    const todo = mine ? ids.filter((id) => !this.have.has(id)) : ids;
    if (!todo.length) return;
    if (mine) for (const id of todo) this.have.add(id);
    const fresh = award(who, todo);
    if (fresh.length) this.set({ stickers: [...this.snap.stickers, ...fresh.map((id) => ({ who, id }))] });
  }

  /** Primeiro acerto de uma peça: ela deixa de mostrar a mão e de ganhar o prazo de peça nova. */
  private learn(action: Action) {
    if (this.learned.has(action)) return;
    this.learned.add(action);
    addLearned(this.learnerId, action);
    this.game?.setLearning(this.learning());
  }

  /**
   * Desafio: uma ordem nova para o tabuleiro, com todas as peças em outro lugar. No Ação, as 15
   * (as bloqueadas e as células vazias também), com o Bate! fixo no centro; no Clássico, as 3.
   */
  private newLayout(): Action[] {
    const acao = this.snap.pieceSet === 'acao';
    return shuffleBoard(this.snap.layout ?? (acao ? ALL_ACTIONS : this.game!.pool), acao ? ['bop'] : []);
  }

  /** Peças em jogo e, no Ação, a próxima a liberar. */
  private pieces(): Pick<Snapshot, 'pool' | 'nextPiece'> {
    const pool = this.game!.pool;
    return { pool, nextPiece: this.order?.[pool.length - CLASSIC_POOL.length] ?? null };
  }

  /** "Jogar de novo": repete o último modo (no Passa!, com os mesmos jogadores). */
  restart() {
    if (this.snap.drill) this.startDrill(this.snap.drill.group, { mic: this.micWanted });
    else if (this.snap.mode === 'passa' && this.lastPass) this.startPass(this.lastPass.players, this.lastPass.set, { mic: this.micWanted });
    else if (this.snap.mode === 'revez' && this.lastRelay) this.startRelay(this.lastRelay.players, this.lastRelay.set, { mic: this.micWanted });
    else if (this.snap.mode === 'coop' && this.lastCoop) this.startCoop(this.lastCoop);
    else this.start(this.snap.mode, { mic: this.micWanted });
  }

  // ---------- Passa! ----------

  private passConfig(set: PieceSet): GameConfig {
    const order = createUnlockOrder();
    this.order = set === 'acao' ? order : null;
    const base = set === 'acao' ? { ...ACTION_CONFIG, pool: (score: number) => actionModePool(score, order) } : CLASSIC_CONFIG;
    return { ...base, passEveryBeats: PASS_EVERY_BEATS };
  }

  /** Rodada nova: 85 BPM, parada esperando o "Pronto!". */
  private newPassGame(set: PieceSet) {
    this.game = new Game(this.passConfig(set));
    this.game.handoff();
    this.asked.clear();
    this.visual = [];
  }

  private passView(p: Partial<PassView>): PassView {
    const ses = this.session!;
    return {
      kind: 'passa', players: ses.players, current: ses.player.id, hits: { ...ses.hits }, wins: { ...ses.wins },
      out: [...ses.out], round: ses.round, duel: ses.duel, reason: null, readyAt: 0, ...p,
    };
  }

  /** Começa o Passa!. Chamar dentro do toque (libera o áudio). `mic: false` como em `start`. */
  async startPass(players: Player[], set: PieceSet, o: { mic?: boolean } = {}) {
    this.micWanted = o.mic !== false;
    const audio = await this.ensureAudio();
    Object.assign(audio.names, await loadNames(audio.ctx, players.map((p) => p.id)));
    this.requestWakeLock();
    this.lockOrientation();
    this.stopTimer();
    this.clearOops();
    this.errors = 'acaba'; // no Passa!, quem erra sai (ou perde a rodada)
    this.shuffle = false; // nem trocam de lugar: o tablet passa de mão em mão
    this.lastPass = { players, set };
    this.relay = null;
    this.coop = null;
    this.session = new PassSession(players);
    for (const p of players) recordGame(p.id, helpsOf(p, 'acaba'));
    this.newPassGame(set);
    this.set({
      status: 'passing', mode: 'passa', pieceSet: set, score: 0, bpm: this.game!.bpm, count: 0, level: 1, command: null,
      ...this.pieces(), lastHit: null, streak: 0, stickers: [], fail: null, best: getBest('passa'), newRecord: false, firstRecord: false, lives: null, endless: false,
      off: [], oneTap: false, drill: null, layout: null, coop: null, notYours: null,
      pass: this.passView({ reason: 'start', readyAt: 0 }),
    });
    const first = this.session.player;
    audio.callName(first.id, `Vez de ${first.name}`, audio.now + 0.3);
    this.enableSensors(set === 'acao', set === 'acao' && this.micWanted);
    this.timer = window.setInterval(this.tick, TICK_MS);
  }

  /**
   * "Pronto!": quem está com o tablet confirma e a música volta (no mesmo BPM). No Revezamento,
   * começa a partida de quem está na vez. Chamar dentro do toque.
   */
  resume() {
    if (this.relay) return void this.resumeRelay();
    const g = this.game;
    const ses = this.session;
    if (!g || !ses || !this.audio || this.snap.status !== 'passing') return;
    if (performance.now() < (this.snap.pass?.readyAt ?? 0)) return;
    this.audio.unlock();
    this.applyTurn(ses.player);
    g.resume(this.audio.now + 0.15);
    this.visual = [];
    this.set({
      status: 'countin', command: null, bpm: g.bpm, count: 0, beat: -1, ...this.pieces(), fail: null, lastHit: null,
      pass: this.passView({ reason: null }),
    });
  }

  // ---------- Revezamento ----------

  private relayView(p: Partial<PassView>): PassView {
    const r = this.relay!;
    return {
      kind: 'revez', players: r.players, current: r.player.id, hits: { ...r.scores }, wins: {}, out: [], round: 1,
      duel: false, reason: null, readyAt: 0, ...p,
    };
  }

  /**
   * A partida de quem está na vez, com os ajustes do perfil dele (velocidade, aceleração, peças
   * desligadas e a ordem de liberação), como nos modos solo.
   */
  private relayGame(set: PieceSet) {
    const tune = tuningOf(this.relay!.player);
    const order = set === 'acao' ? unlockOrderFor(tune, createUnlockOrder) : null;
    const base = order ? { ...ACTION_CONFIG, pool: (score: number) => actionModePool(score, order) } : CLASSIC_CONFIG;
    return { game: new Game(applyTuning(base, tune)), tune, order };
  }

  /**
   * Começa o Revezamento (modo-jogo.md, seção 1): cada um joga uma partida inteira, na sua vez,
   * e o tablet só troca de mão entre as partidas. Chamar dentro do toque. `mic: false` como em `start`.
   */
  async startRelay(players: Player[], set: PieceSet, o: { mic?: boolean } = {}) {
    this.micWanted = o.mic !== false;
    const audio = await this.ensureAudio();
    Object.assign(audio.names, await loadNames(audio.ctx, players.map((p) => p.id)));
    this.requestWakeLock();
    this.lockOrientation();
    this.stopTimer();
    this.clearOops();
    this.session = null;
    this.coop = null;
    this.relay = new RelaySession(players);
    this.lastRelay = { players, set };
    this.relayBest = getBest('revez');
    // o tabuleiro de quem começa, parado atrás do cartão "Vez de…"
    const { game, tune, order } = this.relayGame(set);
    this.game = game;
    this.order = order;
    this.visual = [];
    this.set({
      status: 'passing', mode: 'revez', pieceSet: set, score: 0, bpm: game.bpm, count: 0, level: 1, command: null,
      ...this.pieces(), lastHit: null, streak: 0, stickers: [], fail: null, best: 0, newRecord: false, firstRecord: false, lives: null,
      endless: false, off: order ? tune.off : [], oneTap: false, drill: null, layout: null, coop: null, notYours: null,
      pass: this.relayView({ reason: 'start' }),
    });
    const first = this.relay.player;
    audio.callName(first.id, `Vez de ${first.name}`, audio.now + 0.3);
  }

  /** "Pronto!" no Revezamento: a partida de quem está na vez começa, com a contagem. */
  private async resumeRelay() {
    const r = this.relay!;
    if (this.relayStarting || this.snap.status !== 'passing') return;
    if (performance.now() < (this.snap.pass?.readyAt ?? 0)) return;
    this.relayStarting = true;
    try {
      const set = this.snap.pieceSet;
      const { game, tune, order } = this.relayGame(set);
      await this.begin(r.player, game, {
        relay: true,
        // como no Passa!, um erro encerra a vez (vidas e sem fim são dos modos solo)
        errors: 'acaba',
        shuffle: tune.shuffle && !tune.blind, // sem olhar, as peças ficam no lugar
        order,
        sensors: { motion: !!order, mic: !!order && this.micWanted },
        snap: {
          mode: 'revez', pieceSet: set, best: 0, endless: false, off: order ? tune.off : [], drill: null,
          // as figurinhas da partida inteira (de todos) vão para o pódio
          pass: this.relayView({ reason: null }), stickers: this.snap.stickers,
        },
      });
    } finally {
      this.relayStarting = false;
    }
  }

  /** Revezamento: a vez de quem errou acaba; o próximo recebe o tablet, ou vem o pódio. */
  private handleRelayFail(e: Extract<GameEvent, { type: 'fail' }>) {
    const a = this.audio!;
    const r = this.relay!;
    this.motion.disarm();
    this.mic.release(); // a vez acabou: a próxima abre o microfone na contagem dela
    a.fail(a.now);
    navigator.vibrate?.([80, 60, 200]);
    const fail = { reason: e.reason, expected: e.expected, got: e.got };
    const out = r.finish(this.game!.score);
    this.game!.handoff(); // a música para; o tabuleiro fica até o "Pronto!" (a peça certa aparece nele)
    this.visual = [];
    if (out.kind === 'next') {
      a.callName(out.next.id, `Vez de ${out.next.name}`, a.now + FAIL_REVEAL_MS / 1000 + 0.2);
      this.set({
        status: 'passing', command: null, fail, streak: 0,
        pass: this.relayView({ reason: 'turn', loser: out.done.id, readyAt: this.readyIn(FAIL_REVEAL_MS + OUT_DELAY_MS) }),
      });
      return;
    }
    // fim: o recorde é do grupo, os pontos somados de todos
    this.stopTimer();
    const total = r.total;
    const newRecord = total > 0 && total > this.relayBest;
    if (newRecord) setBest('revez', total);
    a.fanfare(a.now + 0.9);
    const ranking = r.ranking();
    this.set({
      status: 'over', command: null, fail, score: total, streak: 0, best: Math.max(total, this.relayBest), newRecord, firstRecord: newRecord && this.relayBest === 0,
      pass: this.relayView({ winner: ranking[0].id, ranking: ranking.map((p) => p.id), places: r.places() }),
    });
    this.wakeLock?.release().catch(() => {});
    this.wakeLock = null;
    this.unlockOrientation();
  }

  // ---------- Cooperativo ----------

  /**
   * Começa o Cooperativo (modo-jogo.md, seção 2): o tablet deitado na mesa, `players[0]` embaixo e
   * `players[1]` em cima. Uma partida só, do time: as peças entram como no Ação (só as de toque),
   * alternando os lados, no ritmo do mais calmo dos dois. Chamar dentro do toque.
   */
  async startCoop(players: [Player, Player]) {
    this.micWanted = false;
    const order = createCoopOrder();
    const sides = coopSides(order);
    const [ta, tb] = [tuningOf(players[0]), tuningOf(players[1])];
    const team = coopTuning(ta, tb);
    const cfg = applyTuning(
      { ...ACTION_CONFIG, pool: (score: number) => actionModePool(score, order), extraBeats: coopExtraBeats(sides, players) },
      team,
    );
    this.lastCoop = players;
    const endless = team.errors === 'sem-fim';
    await this.begin(null, new Game(cfg), {
      coop: {
        players, sides,
        learned: [new Set(loadLearned(players[0].id)), new Set(loadLearned(players[1].id))],
        have: [new Set(loadStickers(players[0].id)), new Set(loadStickers(players[1].id))],
      },
      errors: team.errors,
      shuffle: false,
      order,
      sensors: { motion: false, mic: false },
      snap: {
        mode: 'coop', pieceSet: 'acao', best: endless ? 0 : getBest('coop'), endless, off: [], drill: null,
        coop: { players, sides, oneTap: [ta.oneTap, tb.oneTap], timeBar: [ta.timeBar, tb.timeBar] },
      },
    });
  }

  private readyIn(ms: number) {
    return performance.now() + ms;
  }

  /** Pausa a partida (ou a passagem do Passa!). Fora de jogo, não faz nada. */
  pause() {
    const st = this.snap.status;
    if (!this.game) return;
    if (st === 'passing' || st === 'oops') this.mic.release(); // pausada (ou em segundo plano), o microfone fecha
    if (st === 'passing') {
      this.pausedFrom = 'passing';
      this.set({ status: 'paused' });
      return;
    }
    if (st === 'oops') {
      // o jogo já está parado esperando a contagem: só não volta sozinho
      this.clearOops();
      this.pausedFrom = 'play';
      this.set({ status: 'paused', command: null, count: 0, fail: null });
      return;
    }
    if (st !== 'playing' && st !== 'countin') return;
    this.pausedFrom = 'play';
    this.game.handoff(); // para a música já; o comando em aberto é descartado
    this.motion.disarm();
    this.mic.release(); // pausada (ou em segundo plano), o microfone fecha
    this.visual = [];
    this.set({ status: 'paused', command: null, count: 0 });
  }

  /** "Continuar": volta com contagem de 4, no mesmo BPM. Chamar dentro do toque. */
  continuePlay() {
    const g = this.game;
    if (!g || !this.audio || this.snap.status !== 'paused') return;
    this.audio.unlock();
    this.requestWakeLock();
    this.immersive();
    if (this.pausedFrom === 'passing') {
      // de volta à passagem; o "Pronto!" espera um pouco, como sempre
      this.set({ status: 'passing', pass: this.snap.pass && { ...this.snap.pass, readyAt: this.readyIn(READY_DELAY_MS) } });
      this.holdMic();
      return;
    }
    this.idleMisses = 0;
    g.resume(this.audio.now + 0.15);
    this.visual = [];
    this.set({ status: 'countin', command: null, count: 0, beat: -1, lastHit: null, ...this.pieces() });
    this.holdMic(); // reabre na contagem da volta
  }

  stop() {
    this.stopTimer();
    this.clearOops();
    this.motion.disable();
    this.mic.release();
    this.wakeLock?.release().catch(() => {});
    this.wakeLock = null;
    this.unlockOrientation();
    this.set({ status: 'idle', command: null });
  }

  /**
   * Quanto do prazo do comando na tela ainda resta (1 → 0), ou null sem comando. Lido a
   * cada quadro pela barra de prazo, fora do estado do React (snapshot só muda por evento).
   */
  deadlineLeft(): number | null {
    const w = this.cmdWindow;
    if (!w || !this.audio || this.snap.status !== 'playing' || !this.snap.command) return null;
    return Math.min(1, Math.max(0, (w.end - this.heardNow()) / (w.end - w.start)));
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
        a.beat(e.time, e.index, e.spb, e.countin);
        break;
      case 'command':
        if (this.snap.mode === 'beat') a.actionSfx(e.action, e.time);
        else a.voice(e.action, e.time);
        break;
      case 'pass': {
        // voz cravada no tempo 1 (junto com o aviso na tela); apito logo depois, fechando;
        // e o nome de quem recebe o tablet ("Passa!… Ana!")
        a.voice('pass', e.time);
        a.pass(e.time + 0.45);
        const next = this.session?.next;
        if (next) a.callName(next.id, next.name, e.time + 0.9);
        break;
      }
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
      if (e.type === 'beat') {
        // contagem 4-3-2-1 e os 4 pontos da batida, no instante em que cada batida é ouvida
        this.set({ count: e.count, beat: e.index % BEATS_PER_BAR });
      } else if (e.type === 'command') {
        if (this.coop) this.coopFocus(e.action); // a mão animada é de quem vai responder
        this.cmdWindow = { start: e.time, end: e.deadline };
        const n = (this.asked.get(e.action) ?? 0) + 1;
        this.asked.set(e.action, n);
        const glow = this.glowMode === 'sempre' || (this.glowMode === 'novas' && n <= NEW_ACTION_REQUESTS);
        const sensors = this.sensorFlags();
        this.set({
          status: 'playing', command: e.action, commandId: this.snap.commandId + 1, glow,
          demo: !this.learned.has(e.action), motionProgress: 0, ...sensors,
        });
        if (isMotion(e.action) && sensors.motionAvailable) this.armMotion(e.action);
        if (e.action === 'shout' && sensors.micAvailable) this.armMic();
      } else if (e.type === 'pass' && this.session) {
        // sensores desarmados: o movimento de entregar o tablet não vira gesto
        this.motion.disarm();
        this.mic.disarm();
        this.session.pass();
        const waitMeasure = Math.max(0, (this.game!.pauseEnd - heard) * 1000);
        this.set({
          // o elogio é de quem está com o tablet: a sequência recomeça com a vez
          status: 'passing', command: null, streak: 0,
          pass: this.passView({ reason: 'pass', readyAt: this.readyIn(Math.max(READY_DELAY_MS, waitMeasure)) }),
        });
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
      () => this.input(action, 'sensor'),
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
    // mexer o tablet no treino também não deve girar a tela
    if (isMotion(action)) this.lockOrientation();
    else this.unlockOrientation();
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
    // o Aprender fecha ao abrir o minidesafio: não desliga os sensores que ele acabou de ligar
    if (this.timer !== undefined) return;
    this.stopPractice();
    this.motion.disable();
    this.unlockOrientation();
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
      () => this.input('shout', 'sensor'),
    );
  }

  /** `source`: de onde veio a ação (toque/teclado ou o detector de sensor/microfone). */
  input(action: Action, source: 'touch' | 'sensor' = 'touch') {
    const st = this.snap.status;
    if (!this.game || !this.audio || st === 'over' || st === 'idle' || st === 'passing' || st === 'paused' || st === 'oops')
      return;
    // regra de ouro estendida: durante uma ação de sensor, toque não vira erro
    const sensors = this.sensorFlags();
    if (source === 'touch' && touchIgnored(this.snap.command, { motion: sensors.motionAvailable, mic: sensors.micAvailable }))
      return;
    if (this.coop) {
      // Cooperativo: a peça do outro lado, na vez do outro, não conta (a peça avisa de quem é a vez)
      const cmd = this.snap.command;
      if (cmd && sideOf(action, this.coop.sides) !== sideOf(cmd, this.coop.sides)) {
        this.set({ notYours: action, notYoursId: this.snap.notYoursId + 1 });
        return;
      }
      this.coopFocus(action);
    }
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
        recordHit(this.learnerId, action, e.reaction);
        this.session?.hit();
        this.idleMisses = 0;
        this.learn(action);
        // Ação: o acerto que fecha 10 pontos libera uma peça (a última do pool)
        const grew = this.game.pool.length > this.snap.pool.length;
        // Desafio: a cada 20 pontos as peças trocam de lugar, e o comando seguinte dá tempo de achá-las
        const moved = this.shuffle && this.game.score % SHUFFLE_EVERY === 0;
        if (moved) this.game.extendNext(SHUFFLE_EXTRA_BEATS);
        // comemorações: elogio a cada 5 seguidos (não no minidesafio, que acaba em 5) e o recorde batido
        const streak = this.snap.streak + 1;
        const praise = this.snap.drill ? null : praiseFor(streak);
        // (no Passa! e no Revezamento, o recorde é do grupo: não há "Novo recorde!" no meio). No
        // Cooperativo, o placar é o do time, e o recorde também: o aviso vale, mas a figurinha
        // "Recorde batido" ("passe o seu recorde") não
        const passed = !this.session && !this.relay && !this.snap.drill && !this.snap.endless && passedRecord(this.game.score, this.snap.best);
        const record = passed && !this.coop;
        this.set({
          score: this.game.score, command: null, ...this.pieces(),
          ...(grew ? { unlocked: this.game.pool[this.game.pool.length - 1], unlockId: this.snap.unlockId + 1 } : {}),
          ...(moved ? { layout: this.newLayout(), layoutId: this.snap.layoutId + 1 } : {}),
          lastHit: action, hitId: this.snap.hitId + 1, streak,
          ...(praise ? { praise, praiseId: this.snap.praiseId + 1 } : {}),
          ...(passed ? { recordId: this.snap.recordId + 1 } : {}),
          ...(this.session ? { pass: this.passView({ reason: null }) } : {}),
        });
        // álbum: as figurinhas deste acerto (as peças liberadas só contam no Ação solo)
        const acaoSolo = !this.session && !this.coop && this.snap.pieceSet === 'acao';
        const gains = hitStickers({
          streak,
          record,
          unlocked: acaoSolo && grew,
          allUnlocked: acaoSolo && grew && this.snap.nextPiece === null,
          learned: this.learned.size,
        });
        if (this.coop) {
          // no Cooperativo, a sequência é do time: as figurinhas de sequência vão para os dois
          const team = gains.filter((id) => STREAK_STICKERS.some(([, s]) => s === id));
          this.give(gains.filter((id) => !team.includes(id)));
          for (const p of this.coop.players) this.give(team, p.id);
        } else this.give(gains);
        if (this.snap.drill && this.game.score >= this.snap.drill.goal) return this.winDrill();
      } else if (e.type === 'speedup') {
        a.speedup(a.now + 0.15);
        this.set({ bpm: e.bpm, level: this.snap.level + 1, speedupId: this.snap.speedupId + 1 });
        // no Passa!, a velocidade é do grupo: a figurinha fica para os modos solo (e para o time, no Cooperativo)
        if (this.coop) for (const p of this.coop.players) this.give(speedStickers(this.snap.level), p.id);
        else if (!this.session && !this.snap.drill) this.give(speedStickers(this.snap.level));
      } else if (e.type === 'fail') {
        this.handleFail(e);
      }
    }
  }

  private handleFail(e: Extract<GameEvent, { type: 'fail' }>) {
    // relatório: o erro é de quem está com o tablet (no Passa!, o da vez; no Cooperativo, o dono da peça pedida)
    const of = e.expected ?? e.got;
    if (this.coop && of) this.coopFocus(of);
    recordFail(this.learnerId, e.reason, e.expected, e.got);
    if (this.session) return this.handlePassFail(e);
    if (this.relay) return this.handleRelayFail(e);
    if (this.errors === 'sem-fim' || (this.errors === 'vidas' && this.livesLeft > 1)) return this.loseLife(e);
    if (this.errors === 'vidas') this.livesLeft = 0;
    const a = this.audio!;
    this.stopTimer();
    this.motion.disarm();
    this.mic.release();
    a.fail(a.now);
    navigator.vibrate?.([80, 60, 200]);
    const score = this.game!.score;
    // minidesafio: sem recorde
    const newRecord = !this.snap.drill && score > 0 && score > this.snap.best;
    if (newRecord) {
      setBest(this.snap.mode, score);
      a.fanfare(a.now + 0.9);
    }
    this.set({
      status: 'over', command: null, score, streak: 0,
      fail: { reason: e.reason, expected: e.expected, got: e.got },
      best: Math.max(score, this.snap.best), newRecord, firstRecord: newRecord && this.snap.best === 0,
      lives: this.snap.lives && { ...this.snap.lives, left: 0 },
    });
    this.wakeLock?.release().catch(() => {});
    this.wakeLock = null;
    this.unlockOrientation();
  }

  /** Minidesafio vencido: a música para na hora e vem a fanfarra. */
  private winDrill() {
    const a = this.audio!;
    this.stopTimer();
    this.game!.handoff();
    this.motion.disarm();
    this.mic.release();
    this.visual = [];
    a.fanfare(a.now + 0.3);
    this.set({ status: 'over', command: null, drill: { ...this.snap.drill!, won: true } });
    this.give(['desafio']);
    this.wakeLock?.release().catch(() => {});
    this.wakeLock = null;
    this.unlockOrientation();
  }

  /**
   * Erro que não encerra (vidas ou sem fim): a peça certa aparece, a música para, a
   * velocidade volta um degrau e, depois do "Ops!", a partida segue com contagem de 4.
   */
  private loseLife(e: Extract<GameEvent, { type: 'fail' }>) {
    const a = this.audio!;
    const g = this.game!;
    this.motion.disarm();
    this.mic.disarm();
    a.fail(a.now);
    navigator.vibrate?.([80, 60, 200]);
    if (this.errors === 'vidas') this.livesLeft--;
    this.idleMisses = e.reason === 'timeout' ? this.idleMisses + 1 : 0;
    g.handoff();
    const slower = g.slowDown();
    this.visual = [];
    this.set({
      status: 'oops', command: null, streak: 0, fail: { reason: e.reason, expected: e.expected, got: e.got },
      bpm: g.bpm, level: slower ? Math.max(1, this.snap.level - 1) : this.snap.level,
      lives: this.snap.lives && { ...this.snap.lives, left: this.livesLeft },
    });
    this.oopsTimer = window.setTimeout(() => this.afterOops(), FAIL_REVEAL_MS + OOPS_MS);
  }

  private afterOops() {
    this.oopsTimer = undefined;
    const g = this.game;
    if (!g || !this.audio || this.snap.status !== 'oops') return;
    if (this.idleMisses >= IDLE_PAUSE_MISSES) {
      // ninguém jogando: pausa, em vez de a música seguir sozinha para sempre
      this.pausedFrom = 'play';
      this.set({ status: 'paused', command: null, count: 0, fail: null });
      return;
    }
    g.resume(this.audio.now + 0.15);
    this.visual = [];
    this.set({ status: 'countin', command: null, count: 0, beat: -1, fail: null, lastHit: null, ...this.pieces() });
  }

  private clearOops() {
    if (this.oopsTimer !== undefined) clearTimeout(this.oopsTimer);
    this.oopsTimer = undefined;
  }

  /** Passa!: quem errou sai (3–4) ou perde a rodada (2); no fim, o pódio. */
  private handlePassFail(e: Extract<GameEvent, { type: 'fail' }>) {
    const a = this.audio!;
    const ses = this.session!;
    this.motion.disarm();
    this.mic.disarm();
    a.fail(a.now);
    navigator.vibrate?.([80, 60, 200]);
    const fail = { reason: e.reason, expected: e.expected, got: e.got };
    const r = ses.fail();
    // "Vez de Léo" quando o cartão aparece, depois da revelação do erro
    if (r.kind !== 'match') a.callName(r.next.id, `Vez de ${r.next.name}`, a.now + FAIL_REVEAL_MS / 1000 + 0.2);
    if (r.kind === 'out') {
      this.game!.handoff(); // segue no mesmo ritmo com o próximo
      this.set({
        status: 'passing', command: null, fail, streak: 0,
        pass: this.passView({ reason: 'out', loser: r.out.id, readyAt: this.readyIn(FAIL_REVEAL_MS + OUT_DELAY_MS) }),
      });
      return;
    }
    if (r.kind === 'round') {
      this.newPassGame(this.snap.pieceSet);
      this.set({
        status: 'passing', command: null, fail, score: 0, streak: 0, bpm: this.game!.bpm, level: 1, ...this.pieces(),
        pass: this.passView({
          reason: 'round', loser: r.loser.id, winner: r.winner.id, readyAt: this.readyIn(FAIL_REVEAL_MS + OUT_DELAY_MS),
        }),
      });
      return;
    }
    // fim da partida: recorde = acertos somados de todos
    this.stopTimer();
    this.mic.release();
    const total = ses.total;
    const newRecord = total > 0 && total > this.snap.best;
    if (newRecord) setBest('passa', total);
    a.fanfare(a.now + 0.9);
    this.set({
      status: 'over', command: null, fail, score: total, streak: 0, best: Math.max(total, this.snap.best), newRecord, firstRecord: newRecord && this.snap.best === 0,
      pass: this.passView({ winner: r.winner.id, ranking: ses.ranking(r.winner).map((p) => p.id) }),
    });
    // álbum: a "Turma de 4" para todos (com 4 pessoas) e o "Campeão" para quem venceu
    for (const [who, id] of passStickers(this.snap.pass!.players.map((p) => p.id), r.winner.id)) this.give([id], who);
    this.wakeLock?.release().catch(() => {});
    this.wakeLock = null;
    this.unlockOrientation();
  }

  private stopTimer() {
    if (this.timer !== undefined) clearInterval(this.timer);
    this.timer = undefined;
  }

  /** Tela cheia e, com ela concedida, a orientação travada. Chamar dentro do toque. */
  immersive() {
    const fs = document.fullscreenElement ? undefined : document.documentElement.requestFullscreen?.();
    Promise.resolve(fs)
      .catch(() => {})
      .then(() => this.lockOrientation());
  }

  /**
   * Trava a tela na orientação atual (exige tela cheia ou o app instalado). Assim,
   * virar o tablet no Atende! ou incliná-lo no Bebe! não gira a interface no meio
   * da jogada. Fora da partida a tela volta a girar (WCAG 1.3.4).
   */
  lockOrientation() {
    const o = screen.orientation as (ScreenOrientation & { lock?: (t: OrientationType) => Promise<void> }) | undefined;
    try {
      o?.lock?.(o.type).catch(() => {}); // sem tela cheia ou sem suporte: segue sem travar
    } catch {
      /* sem suporte */
    }
  }

  private unlockOrientation() {
    try {
      screen.orientation?.unlock();
    } catch {
      /* sem suporte */
    }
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
