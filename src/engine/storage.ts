import { activeProfile, setProfileBest } from './players';

/** Nível de volume: 0 desligado, 1 baixo, 2 médio, 3 alto (o volume de sempre). */
export type Level = 0 | 1 | 2 | 3;
/** Velocidade da voz sintética do Android (a gravada toca como foi gravada). */
export type VoiceRate = 'devagar' | 'normal' | 'rapida';
/**
 * Tema da tela (proposta, 8.8): o de sempre (roxo-noite), o Alto contraste, para quem enxerga
 * pouco, o Calmo, para quem se incomoda com muito estímulo, e o Claro, para quem prefere a tela
 * clara.
 */
export type Theme = 'padrao' | 'contraste' | 'calmo' | 'claro';
export const THEMES: Theme[] = ['padrao', 'contraste', 'calmo', 'claro'];
/** Animações que se repetem (proposta, 8.7): normais ou reduzidas. */
export type Motion = 'normais' | 'reduzidas';

export interface Settings {
  muted: boolean;
  /** Ajuste fino de latência de áudio, em ms (positivo = som chega mais tarde). */
  latencyMs: number;
  /** Volumes separados: a batida, a voz dos comandos e os efeitos (peças, erro, comemoração). */
  music: Level;
  voice: Level;
  sfx: Level;
  /** Som suave: erro sem buzina, comemoração curta, volume menor e sem picos. */
  soft: boolean;
  voiceRate: VoiceRate;
  /** Tema e animações: do aparelho, como o som (a tela é de todos que estão jogando). */
  theme: Theme;
  /** null = a pessoa ainda não escolheu: segue o "remover animações" do Android. */
  motion: Motion | null;
  /** Menus narrados: segurar um botão fala o nome dele (narrate.ts). Do aparelho, como o tema. */
  narrate: boolean;
}

/** Sem nada gravado: o som de sempre (volumes no máximo, voz sintética rápida) e o tema roxo-noite. */
const DEFAULTS: Settings = {
  muted: false, latencyMs: 0, music: 3, voice: 3, sfx: 3, soft: false, voiceRate: 'rapida', theme: 'padrao', motion: null,
  narrate: false,
};

function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? { ...fallback, ...JSON.parse(v) } : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* armazenamento indisponível */
  }
}

let cache: Settings | null = null;
export const getSettings = (): Settings => (cache ??= read('bopit.settings', DEFAULTS));
export function saveSettings(p: Partial<Settings>) {
  cache = { ...getSettings(), ...p };
  write('bopit.settings', cache);
}

/** Modos com recorde do grupo (os pontos de todos juntos), guardado fora dos perfis. */
const GROUP_MODES = ['passa', 'revez', 'coop'];

/**
 * Recorde de um modo. Nos modos solo, é do perfil ativo; sem perfil, vale o recorde geral
 * (o de antes dos perfis). No Passa!, no Revezamento e no Cooperativo, é do grupo (os pontos de
 * todos juntos), nunca de um perfil.
 */
export function getBest(mode: string): number {
  const p = GROUP_MODES.includes(mode) ? null : activeProfile();
  return p ? (p.best[mode] ?? 0) : (read<Record<string, number>>('bopit.best', {})[mode] ?? 0);
}
export function setBest(mode: string, score: number) {
  const p = GROUP_MODES.includes(mode) ? null : activeProfile();
  if (p) return setProfileBest(p.id, mode, score);
  write('bopit.best', { ...read<Record<string, number>>('bopit.best', {}), [mode]: score });
}

/** Quem já passou pelas boas-vindas (ou já jogava antes delas). */
const WELCOMED = 'bopit.welcomed';

/**
 * Primeira abertura do app: nada do jogo guardado ainda. Quem já jogava antes das
 * boas-vindas tem alguma chave `bopit.*` (o menu grava a lista de perfis ao abrir) e
 * não vê a tela. Leia antes de o menu aparecer.
 */
export function isFirstOpen(kv: Pick<Storage, 'length' | 'key'> | null = typeof localStorage === 'undefined' ? null : localStorage): boolean {
  try {
    if (!kv) return false;
    for (let i = 0; i < kv.length; i++) if (kv.key(i)?.startsWith('bopit.')) return false;
    return true;
  } catch {
    return false; // armazenamento indisponível: segue direto para o menu
  }
}
export const markWelcomed = () => write(WELCOMED, true);

/**
 * Partes ocultas até o dono liberar (decisões de 20/12/2026): só aparecem com `bopit.<nome>` = '1'
 * no localStorage (capturas e teste no tablet). `junto`: o "Jogar junto" do menu; `tecnico`: o
 * cartão Técnico (Sensores) da Área dos adultos.
 */
export function flagOn(name: 'junto' | 'tecnico'): boolean {
  try {
    return localStorage.getItem(`bopit.${name}`) === '1';
  } catch {
    return false;
  }
}
