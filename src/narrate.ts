/**
 * Menus narrados (proposta de interface, 7.13). Com a opção ligada (Ajustes > Narrar botões; do
 * aparelho, como o tema), tocar e segurar um botão fala o nome dele, com a voz do Android (num
 * botão de peça, a voz gravada do comando, se houver). Ao soltar, o botão não é apertado: para
 * apertar, um toque normal. Ajuda quem ainda não lê e quem enxerga pouco.
 *
 * Ficam de fora as peças, no jogo e no Aprender (segurar faz parte de gestos, como o Canta!), e o
 * que marca `data-no-narrate` (o botão de tocar junto com a batida). Os botões "segure N s"
 * (HoldButton) falam o nome e continuam enchendo. Com o som desligado, não fala (como o resto).
 *
 * Ligada, a classe `narrar` no `<html>` impede que segurar selecione o texto do botão.
 */
import { ALL_ACTIONS, type Action } from './engine/actions';
import { runner } from './engine/runner';
import { getSettings } from './engine/storage';

/**
 * Segurar este tempo fala o nome. Mais que um toque demorado (criança pequena, idoso, quem treme),
 * e pouco: quem segura para ouvir não espera muito.
 */
export const NARRATE_HOLD_MS = 600;
/** O dedo pode tremer até isto sem desistir; mais, é rolagem. */
const MOVE_PX = 14;
/** Depois de falar, o clique que vier ao soltar o dedo (até este tempo) não aperta o botão. */
const SWALLOW_MS = 1500;

const TARGET = 'button, [role="button"], [role="switch"], [role="radio"], [role="tab"], a[href]';
const SKIP = '.board, .tut-piece, [data-no-narrate]';

/** O que falar de um botão: o nome e o estado ("Som, ligado"; "Clássico, escolhido"). */
export function spokenName(o: {
  label: string;
  role: string | null;
  checked: string | null;
  pressed: string | null;
  disabled: boolean;
}): string {
  const name = o.label.replace(/\s+/g, ' ').trim();
  if (!name) return '';
  const state =
    o.role === 'switch'
      ? o.checked === 'true'
        ? 'ligado'
        : 'desligado'
      : o.pressed === 'true' || (o.role === 'radio' && o.checked === 'true')
        ? 'escolhido'
        : null;
  return [name, state, o.disabled ? 'indisponível' : null].filter(Boolean).join(', ');
}

/** O texto de um nó como o leitor de tela lê: sem o que é `aria-hidden` (ícones, emoji) e sem SVG. */
function textOf(n: Node): string {
  if (n.nodeType === Node.TEXT_NODE) return n.textContent ?? '';
  if (n.nodeType !== Node.ELEMENT_NODE) return '';
  const el = n as Element;
  if (el.getAttribute('aria-hidden') === 'true' || el.tagName.toLowerCase() === 'svg') return '';
  return [...el.childNodes].map(textOf).join(' ');
}

/** O nome de um botão: o `aria-label`, o `aria-labelledby` ou o texto, e o estado. */
export function nameOf(el: Element): string {
  const by = el.getAttribute('aria-labelledby');
  const label =
    el.getAttribute('aria-label') ??
    (by
      ? by
          .split(/\s+/)
          .map((id) => {
            const x = document.getElementById(id);
            return x ? textOf(x) : '';
          })
          .join(' ')
      : textOf(el));
  return spokenName({
    label,
    role: el.getAttribute('role'),
    checked: el.getAttribute('aria-checked'),
    pressed: el.getAttribute('aria-pressed'),
    disabled: (el as HTMLButtonElement).disabled === true || el.getAttribute('aria-disabled') === 'true',
  });
}

let on = false;
/** Liga ou desliga (Ajustes chama ao mudar; a abertura do app lê das configurações). */
export function setNarrate(v: boolean) {
  on = v;
  document.documentElement.classList.toggle('narrar', v);
  if (!v) cancel();
}

/**
 * `late`: o Chrome só deixa falar depois do primeiro toque solto na página (no toque, a ativação
 * vem ao soltar o dedo). Antes disso, segurar marca o botão e a fala sai ao soltar.
 */
type Press = { el: Element; x: number; y: number; id: number; timer: number; spoke: boolean; late: boolean };
let press: Press | null = null;
let swallow: { el: Element; until: number } | null = null;

function cancel() {
  if (!press) return;
  clearTimeout(press.timer);
  press.el.classList.remove('narrated');
  if (press.spoke) swallow = { el: press.el, until: performance.now() + SWALLOW_MS };
  press = null;
}

function speak(el: Element) {
  const text = nameOf(el);
  if (!text) return;
  const say = el.closest('[data-say]')?.getAttribute('data-say') ?? '';
  const action = say.startsWith('acao:') ? (say.slice(5) as Action) : null;
  runner.narrate(text, action && ALL_ACTIONS.includes(action) ? action : null);
}

const target = (e: Event) => {
  const el = (e.target as Element | null)?.closest?.(TARGET);
  return el && !el.closest(SKIP) ? el : null;
};

/** Põe os ouvintes (uma vez, na abertura do app). Pegam o toque antes de todos (captura). */
export function installNarrator() {
  setNarrate(!!getSettings().narrate);
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!on || !e.isPrimary) return;
      cancel();
      swallow = null;
      const el = target(e);
      if (!el) return;
      const p: Press = {
        el,
        x: e.clientX,
        y: e.clientY,
        id: e.pointerId,
        spoke: false,
        late: false,
        timer: window.setTimeout(() => {
          if (press !== p) return;
          p.spoke = true;
          el.classList.add('narrated');
          if (navigator.userActivation && !navigator.userActivation.hasBeenActive) p.late = true;
          else speak(el);
        }, NARRATE_HOLD_MS),
      };
      press = p;
    },
    true,
  );
  document.addEventListener(
    'pointermove',
    (e) => {
      // mexeu antes de falar: é rolagem, não segurar (depois de falar, soltar fora também não aperta)
      if (press && !press.spoke && e.pointerId === press.id && Math.hypot(e.clientX - press.x, e.clientY - press.y) > MOVE_PX)
        cancel();
    },
    true,
  );
  const up = (e: PointerEvent) => {
    if (!press || e.pointerId !== press.id) return;
    if (press.late && e.type === 'pointerup') speak(press.el);
    cancel();
  };
  document.addEventListener('pointerup', up, true);
  document.addEventListener('pointercancel', up, true);
  // o clique de soltar o dedo depois de falar não aperta o botão
  document.addEventListener(
    'click',
    (e) => {
      if (!swallow) return;
      const s = swallow;
      swallow = null;
      if (performance.now() < s.until && s.el.contains(e.target as Node)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  // segurar não abre o menu do Android (seleção de texto, "copiar")
  document.addEventListener(
    'contextmenu',
    (e) => {
      if (on && target(e)) e.preventDefault();
    },
    true,
  );
}
