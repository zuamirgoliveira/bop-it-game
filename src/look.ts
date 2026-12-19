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

/** Animações reduzidas: a escolha da pessoa ou, se ela não escolheu, a do Android. */
export function reducedMotion(s: Pick<Settings, 'motion'> = getSettings(), systemReduces = !!system?.matches): boolean {
  return s.motion ? s.motion === 'reduzidas' : systemReduces;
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
