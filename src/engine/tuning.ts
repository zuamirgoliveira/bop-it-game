/**
 * "Como <nome> joga": ajustes de cada perfil (velocidade, aceleração, toque antes da hora,
 * brilho na peça pedida, peças trocando de lugar) e as predefinições Começando, Normal e Desafio. O Tempo extra
 * (`Player.help`) faz parte da predefinição. Os valores são um ponto de partida, a validar
 * com quem joga (proposta de interface, seção 7.4).
 */
import { EXTRAS, SHUFFLE_EVERY, type Action } from './actions';
import { KIDS_CONFIG, type GameConfig } from './game';
import { cleanKeys, type Keys } from './keys';
import { HELP, type Help, type Player } from './players';

/** Aceleração: não acelera, devagar (metade do ritmo do modo) ou normal. */
export type Accel = 'nao' | 'devagar' | 'normal';
/** Brilho na peça pedida: sempre, só nos primeiros pedidos de cada peça na partida, ou nunca. */
export type Glow = 'sempre' | 'novas' | 'nunca';
/** Quando errar: a partida acaba, há 3 vidas, ou não acaba nunca (modo Tranquilo). */
export type Errors = 'acaba' | 'vidas' | 'sem-fim';

/** Vidas do ajuste "3 vidas". */
export const LIVES = 3;

export interface Tuning {
  /** Velocidade no começo da partida (BPM). */
  startBpm: number;
  /** Velocidade máxima (BPM). Sem aceleração, não conta. */
  maxBpm: number;
  accel: Accel;
  /** Toque antes de ouvir o comando: não conta (true) ou é erro (false). */
  earlyOk: boolean;
  glow: Glow;
  errors: Errors;
  /** Barra embaixo do comando que esvazia até o prazo. Desligada no Começando: ver o relógio aflige algumas crianças. */
  timeBar: boolean;
  /** Modos solo: as peças trocam de lugar no tabuleiro a cada `SHUFFLE_EVERY` pontos (Desafio). */
  shuffle: boolean;
  /** Gestos: toda peça funciona com um toque, como o Bate! (motor fino, idosos). */
  oneTap: boolean;
  /**
   * Jogar sem olhar (cegos e baixa visão severa): no Clássico, o tabuleiro vira três faixas grandes,
   * cada uma com o seu som, e o fim é falado. Vale também um toque em todas as peças.
   */
  blind: boolean;
  /** Sem mexer o tablet: Bebe!, Nina!, Atende!, Serra! e Grita! viram cartões de tocar. */
  touchOnly: boolean;
  /** Modo Ação: peças extras desligadas (não aparecem e não são pedidas). As 3 clássicas ficam sempre. */
  off: Action[];
  /** Modo Ação: peças novas sempre na mesma ordem (previsível), em vez de sorteadas. */
  fixedOrder: boolean;
  /** Teclas e acionadores: a tecla escolhida para cada peça (sem escolha, as de sempre; keys.ts). */
  keys: Keys;
}

/** Campos de dificuldade: as predefinições definem estes. Os de adaptação (peças, gestos, sensores, ordem) não mudam com elas. */
type PresetTune = Pick<Tuning, 'startBpm' | 'maxBpm' | 'accel' | 'earlyOk' | 'glow' | 'errors' | 'timeBar' | 'shuffle'>;

export const START_BPM_RANGE: [number, number] = [60, 120];
export const MAX_BPM_RANGE: [number, number] = [100, 160];
export const BPM_STEP = 5;
const ACCELS: Accel[] = ['nao', 'devagar', 'normal'];
const GLOWS: Glow[] = ['sempre', 'novas', 'nunca'];
const ERRORS: Errors[] = ['acaba', 'vidas', 'sem-fim'];

const NORMAL_PRESET: PresetTune = {
  startBpm: 85,
  maxBpm: 140,
  accel: 'normal',
  earlyOk: false,
  glow: 'sempre',
  errors: 'acaba',
  timeBar: true,
  shuffle: false,
};

/** O jogo como sempre foi. */
export const NORMAL_TUNING: Tuning = {
  ...NORMAL_PRESET, oneTap: false, blind: false, touchOnly: false, off: [], fixedOrder: false, keys: {},
};

export type PresetId = 'comecando' | 'normal' | 'desafio';
export const PRESET_ORDER: PresetId[] = ['comecando', 'normal', 'desafio'];

/**
 * Predefinições. Ícones sem 🐢🐇 (são do Tempo extra) e sem ⚡ (é do modo Ação).
 * A escolha de peças entra nelas no item 2.4.
 */
export const PRESETS: Record<PresetId, { label: string; icon: string; desc: string; help: Help; tune: PresetTune }> = {
  comecando: {
    label: 'Começando',
    icon: 'broto',
    desc: 'Mais devagar, com mais tempo e 3 vidas. Tocar antes da hora não conta.',
    help: 'muita',
    tune: { startBpm: 70, maxBpm: 110, accel: 'devagar', earlyOk: true, glow: 'sempre', errors: 'vidas', timeBar: false, shuffle: false },
  },
  normal: { label: 'Normal', icon: 'sorriso', desc: 'O jogo de sempre.', help: 'nenhuma', tune: NORMAL_PRESET },
  desafio: {
    label: 'Desafio',
    icon: 'chama',
    desc: `Começa rápido, vai mais longe, a peça pedida não brilha e as peças trocam de lugar a cada ${SHUFFLE_EVERY} pontos.`,
    help: 'nenhuma',
    tune: { startBpm: 100, maxBpm: 160, accel: 'normal', earlyOk: false, glow: 'nunca', errors: 'acaba', timeBar: true, shuffle: true },
  },
};

const num = (v: unknown, [lo, hi]: [number, number], def: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def;
const oneOf = <T extends string>(v: unknown, opts: T[], def: T): T => (opts.includes(v as T) ? (v as T) : def);

/** Ajustes completos de um jogador: o que faltar (ou vier estragado do armazenamento) vem do Normal. */
export function tuningOf(p?: Pick<Player, 'tune'> | null): Tuning {
  const s: Partial<Tuning> = p?.tune && typeof p.tune === 'object' ? p.tune : {};
  const n = NORMAL_TUNING;
  const t = {
    startBpm: num(s.startBpm, START_BPM_RANGE, n.startBpm),
    maxBpm: num(s.maxBpm, MAX_BPM_RANGE, n.maxBpm),
    accel: oneOf(s.accel, ACCELS, n.accel),
    earlyOk: typeof s.earlyOk === 'boolean' ? s.earlyOk : n.earlyOk,
    glow: oneOf(s.glow, GLOWS, n.glow),
    errors: oneOf(s.errors, ERRORS, n.errors),
    timeBar: typeof s.timeBar === 'boolean' ? s.timeBar : n.timeBar,
    oneTap: typeof s.oneTap === 'boolean' ? s.oneTap : n.oneTap,
    blind: typeof s.blind === 'boolean' ? s.blind : n.blind,
    touchOnly: typeof s.touchOnly === 'boolean' ? s.touchOnly : n.touchOnly,
    off: Array.isArray(s.off) ? EXTRAS.filter((a) => s.off!.includes(a)) : n.off,
    fixedOrder: typeof s.fixedOrder === 'boolean' ? s.fixedOrder : n.fixedOrder,
    keys: cleanKeys(s.keys),
  };
  // perfil gravado antes deste ajuste existir: quem estava no Desafio continua nele
  const d = PRESETS.desafio.tune;
  const wasDesafio = (Object.keys(d) as (keyof PresetTune)[]).every((k) => k === 'shuffle' || t[k] === d[k]);
  return { ...t, shuffle: typeof s.shuffle === 'boolean' ? s.shuffle : wasDesafio };
}

/** A predefinição igual aos ajustes e ao Tempo extra do jogador, ou null (personalizado). */
export function presetOf(p: Pick<Player, 'help' | 'tune'>): PresetId | null {
  const t = tuningOf(p);
  const same = (id: PresetId) => {
    const pr = PRESETS[id];
    return pr.help === p.help && (Object.keys(pr.tune) as (keyof PresetTune)[]).every((k) => pr.tune[k] === t[k]);
  };
  return PRESET_ORDER.find(same) ?? null;
}

/** Tempo extra e ajustes de dificuldade de uma predefinição. */
export const presetValues = (id: PresetId): { help: Help; tune: PresetTune } => ({
  help: PRESETS[id].help,
  tune: { ...PRESETS[id].tune },
});

/** Aplica a predefinição ao jogador, mantendo as adaptações dele (peças, gestos, sensores, ordem). */
export function applyPreset(p: Pick<Player, 'tune'>, id: PresetId): { help: Help; tune: Tuning } {
  return { help: PRESETS[id].help, tune: { ...tuningOf(p), ...PRESETS[id].tune } };
}

/**
 * Configuração do jogo com os ajustes da pessoa (modos solo). "Devagar" dobra os acertos
 * entre uma aceleração e outra; "não acelera" põe o teto na velocidade do começo. A janela
 * que encolhe depois do teto (Clássico) só vale com a aceleração normal.
 */
export function applyTuning(cfg: GameConfig, t: Pick<Tuning, 'startBpm' | 'maxBpm' | 'accel'>): GameConfig {
  const { minWindowBeats, windowStep, ...rest } = cfg;
  return {
    ...rest,
    startBpm: t.startBpm,
    maxBpm: t.accel === 'nao' ? t.startBpm : Math.max(t.startBpm, t.maxBpm),
    hitsPerStep: t.accel === 'devagar' ? cfg.hitsPerStep * 2 : cfg.hitsPerStep,
    ...(t.accel === 'normal' && minWindowBeats !== undefined ? { minWindowBeats, windowStep } : {}),
  };
}

/** Segundos para responder a um comando de toque nesta velocidade (para mostrar ao adulto). */
export const responseSeconds = (bpm: number, help: Help) =>
  ((KIDS_CONFIG.windowBeats + HELP[help].extraBeats) * 60) / bpm;

const ACCEL_TEXT: Record<Accel, string> = { nao: 'não acelera', devagar: 'acelera devagar', normal: 'acelera normal' };
const GLOW_TEXT: Record<Glow, string> = { sempre: 'brilho sempre', novas: 'brilho só nas novas', nunca: 'sem brilho' };
const ERRORS_TEXT: Record<Errors, string> = { acaba: 'acaba no 1º erro', vidas: `${LIVES} vidas`, 'sem-fim': 'sem fim' };

/**
 * Resumo do "Personalizado": a predefinição mais parecida e o que muda nela, por exemplo
 * "Começando, mas começa em 75 · brilho só nas novas".
 */
export function tuningSummary(p: Pick<Player, 'help' | 'tune'>): string {
  const t = tuningOf(p);
  const extra = HELP[p.help].extraBeats;
  const diffs = (id: PresetId) => {
    const { tune: b, help } = PRESETS[id];
    return [
      t.startBpm !== b.startBpm && `começa em ${t.startBpm}`,
      t.accel !== b.accel && ACCEL_TEXT[t.accel],
      t.accel !== 'nao' && t.maxBpm !== b.maxBpm && `máximo ${t.maxBpm}`,
      p.help !== help && (extra ? `+${extra} ${extra === 1 ? 'batida' : 'batidas'}` : 'sem tempo extra'),
      t.earlyOk !== b.earlyOk && (t.earlyOk ? 'tocar antes não conta' : 'tocar antes é erro'),
      t.glow !== b.glow && GLOW_TEXT[t.glow],
      t.errors !== b.errors && ERRORS_TEXT[t.errors],
      t.timeBar !== b.timeBar && (t.timeBar ? 'com barra de tempo' : 'sem barra de tempo'),
      t.shuffle !== b.shuffle && (t.shuffle ? 'peças trocam de lugar' : 'peças não trocam de lugar'),
    ].filter((x): x is string => !!x);
  };
  const near = PRESET_ORDER.map((id) => ({ id, d: diffs(id) })).reduce((a, b) => (b.d.length < a.d.length ? b : a));
  return near.d.length ? `${PRESETS[near.id].label}, mas ${near.d.join(' · ')}` : PRESETS[near.id].label;
}

/** Resumo de "Peças e gestos": "um toque · sem mexer o tablet · 8 de 12 peças extras · teclas próprias". */
export function adaptSummary(p: Pick<Player, 'tune'>): string {
  const t = tuningOf(p);
  const on = EXTRAS.length - t.off.length;
  return [
    t.blind ? 'sem olhar' : t.oneTap ? 'um toque' : 'gestos normais',
    t.touchOnly ? 'sem mexer o tablet' : 'mexe o tablet',
    t.off.length ? `${on} de ${EXTRAS.length} peças extras` : 'todas as peças',
    t.fixedOrder && 'ordem fixa',
    Object.keys(t.keys).length > 0 && 'teclas próprias',
  ]
    .filter(Boolean)
    .join(' · ');
}

/**
 * Modo Ação: ordem em que as peças extras chegam, sem as desligadas. Sorteada a cada
 * partida (fáceis antes das difíceis) ou, com `fixedOrder`, sempre a mesma.
 */
export function unlockOrderFor(t: Tuning, random: () => Action[]): Action[] {
  return (t.fixedOrder ? EXTRAS : random()).filter((a) => !t.off.includes(a));
}
