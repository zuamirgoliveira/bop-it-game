import { Settings, THEMES, Theme, getSettings } from './engine/storage';

/*
 * Tema e animações (proposta, 8.7 e 8.8): classes no <html> que o styles.css usa.
 * `tema-<id>` troca os tokens de cor e de tamanho; `anim-reduzidas` para as animações que
 * se repetem. Os dois são do aparelho, como o som.
 */

const system = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

/** O tema gravado; um valor desconhecido (de outra versão do app) vira o padrão. */
export function themeOf(s: Pick<Settings, 'theme'>): Theme {
  return THEMES.includes(s.theme) ? s.theme : 'padrao';
}

/** Tema Calmo: traz junto as animações reduzidas e o som suave, sem mexer no que está gravado. */
export function isCalm(s: Pick<Settings, 'theme'>): boolean {
  return themeOf(s) === 'calmo';
}

/** Animações reduzidas: sempre no tema Calmo; fora dele, a escolha da pessoa ou, se ela não escolheu, a do Android. */
export function reducedMotion(
  s: Pick<Settings, 'motion' | 'theme'> = getSettings(),
  systemReduces = !!system?.matches,
): boolean {
  if (isCalm(s)) return true;
  return s.motion ? s.motion === 'reduzidas' : systemReduces;
}

/**
 * Cor do perfil como o tema pede: no Calmo, com menos saturação (a mesma luminosidade), como as
 * peças. O fator vem do CSS (`--pc-k`, só no `:root.tema-calmo`), então a cor muda junto com o
 * tema, sem desenhar a tela de novo; nos outros temas, o fator é 1 e a cor é a escolhida.
 */
export function tint(color: string): string {
  return `oklch(from ${color} l calc(c * var(--pc-k, 1)) h)`;
}

/** Aplica o tema e as animações gravados: na abertura do app e a cada mudança. */
export function applyLook() {
  const s = getSettings();
  const root = document.documentElement;
  const theme = themeOf(s);
  for (const t of THEMES) if (t !== 'padrao') root.classList.toggle(`tema-${t}`, t === theme);
  root.classList.toggle('anim-reduzidas', reducedMotion(s));
  // a barra de status do Android acompanha o fundo do tema
  const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
  if (bg) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
}

// sem escolha no app, mudar o ajuste do Android vale na hora
system?.addEventListener('change', applyLook);
