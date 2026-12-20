/**
 * Teclas e acionadores (proposta de interface, 7.13). Acionadores Bluetooth e teclados mandam
 * teclas para o tablet (Espaço, Enter, 1, 2, 3, as setas…). Cada perfil pode escolher a tecla
 * de cada peça; sem escolha, valem as de sempre (`ACTIONS[a].key`, as do teclado do computador).
 * Uma tecla escolhida sai da peça que a tinha de sempre, e a peça com tecla escolhida perde as
 * dela: com três acionadores, só as três teclas deles contam para as três peças.
 *
 * As teclas são guardadas pelo código físico (`KeyboardEvent.code`: "Space", "Digit1", "KeyA"),
 * que não muda com o idioma do teclado. Sem código (alguns aparelhos Bluetooth), vale o nome.
 */
import { ACTIONS, ALL_ACTIONS, type Action } from './actions';

/** Teclas escolhidas no perfil: a tecla de cada peça. */
export type Keys = Partial<Record<Action, string>>;

/** Não se escolhem: o Tab navega pelos botões e o Esc fecha (e cancela a escolha). */
export const RESERVED_KEYS = ['Tab', 'Escape'];

/** O código de uma tecla a partir do nome (`KeyboardEvent.key`): ' ' → Space, 'a' → KeyA, '1' → Digit1. */
export function codeOfKey(key: string): string {
  if (key === ' ' || key === 'Spacebar') return 'Space';
  if (/^[a-z]$/i.test(key)) return `Key${key.toUpperCase()}`;
  if (/^[0-9]$/.test(key)) return `Digit${key}`;
  return key;
}

/** As teclas de sempre de cada peça, em códigos (sem repetir: ' ' e 'Space' são a mesma). */
export const DEFAULT_KEYS: Record<Action, string[]> = Object.fromEntries(
  ALL_ACTIONS.map((a) => [a, [...new Set(ACTIONS[a].key.map(codeOfKey))]]),
) as Record<Action, string[]>;

type KeyEv = Pick<KeyboardEvent, 'code' | 'key'>;

/** A tecla de um evento, para guardar: o código físico ou, sem ele, o nome. Null para as que não servem. */
export function keyOf(e: KeyEv): string | null {
  const code = e.code && e.code !== 'Unidentified' ? e.code : codeOfKey(e.key ?? '');
  if (!code || code === 'Unidentified' || code === 'Dead' || code === 'Process') return null;
  return RESERVED_KEYS.includes(code) ? null : code;
}

/** As formas de uma tecla do evento: o código e o nome convertido (um dos dois pode faltar). */
function forms(e: KeyEv): string[] {
  const code = e.code && e.code !== 'Unidentified' ? e.code : null;
  return [code, e.key ? codeOfKey(e.key) : null].filter((k): k is string => !!k);
}

/** A peça de uma tecla escolhida no perfil, ou null (as de sempre não contam aqui). */
export function chosenAction(keys: Keys, e: KeyEv): Action | null {
  const f = forms(e);
  return ALL_ACTIONS.find((a) => !!keys[a] && f.includes(keys[a]!)) ?? null;
}

/** As teclas de uma peça: a escolhida ou, sem ela, as de sempre que nenhuma escolhida ocupa. */
export function keysOf(a: Action, keys: Keys): string[] {
  if (keys[a]) return [keys[a]!];
  const taken = new Set(Object.values(keys));
  return DEFAULT_KEYS[a].filter((k) => !taken.has(k));
}

/** A peça de uma tecla: primeiro as escolhidas, depois as de sempre. */
export function actionForKey(keys: Keys, e: KeyEv): Action | null {
  const chosen = chosenAction(keys, e);
  if (chosen) return chosen;
  // pelo nome antes do código, como sempre foi ('a' é Gira! em qualquer teclado)
  const [code, byName] = [e.code && e.code !== 'Unidentified' ? e.code : null, e.key ? codeOfKey(e.key) : null];
  for (const k of [byName, code]) {
    if (!k) continue;
    const a = ALL_ACTIONS.find((x) => keysOf(x, keys).includes(k));
    if (a) return a;
  }
  return null;
}

/** Escolhe `key` para a peça `a`; se outra peça tinha essa tecla escolhida, ela fica sem. */
export function assignKey(keys: Keys, a: Action, key: string): Keys {
  const next: Keys = {};
  for (const x of ALL_ACTIONS) if (keys[x] && keys[x] !== key && x !== a) next[x] = keys[x];
  next[a] = key;
  return next;
}

/** Volta a peça `a` para as teclas de sempre. */
export function clearKey(keys: Keys, a: Action): Keys {
  const next = { ...keys };
  delete next[a];
  return next;
}

/** Teclas lidas do armazenamento: só peças que existem, texto curto, sem reservadas nem repetidas. */
export function cleanKeys(v: unknown): Keys {
  const out: Keys = {};
  if (!v || typeof v !== 'object') return out;
  const seen = new Set<string>();
  for (const a of ALL_ACTIONS) {
    const k = (v as Record<string, unknown>)[a];
    if (typeof k !== 'string' || !k || k.length > 32 || RESERVED_KEYS.includes(k) || seen.has(k)) continue;
    seen.add(k);
    out[a] = k;
  }
  return out;
}

const NAMES: Record<string, string> = {
  Space: 'Espaço',
  Enter: 'Enter',
  NumpadEnter: 'Enter',
  Backspace: 'Apagar',
  ArrowLeft: 'Seta ←',
  ArrowRight: 'Seta →',
  ArrowUp: 'Seta ↑',
  ArrowDown: 'Seta ↓',
  PageUp: 'Page Up',
  PageDown: 'Page Down',
  MediaPlayPause: 'Play/Pausa',
  MediaTrackNext: 'Próxima faixa',
  MediaTrackPrevious: 'Faixa anterior',
  ShiftLeft: 'Shift',
  ShiftRight: 'Shift direito',
  ControlLeft: 'Ctrl',
  ControlRight: 'Ctrl direito',
  AltLeft: 'Alt',
  AltRight: 'Alt direito',
};

/** O nome de uma tecla para mostrar: "Espaço", "Enter", "A", "1", "Seta ←". */
export function keyLabel(k: string): string {
  if (NAMES[k]) return NAMES[k];
  const m = /^(?:Key|Digit)(.)$/.exec(k);
  if (m) return m[1];
  const n = /^Numpad(\d)$/.exec(k);
  if (n) return `${n[1]} (numérico)`;
  return k;
}

/** Resumo para o editor: "As de sempre" ou "Bate 1 · Gira 2 · Puxa 3". */
export function keysSummary(keys: Keys): string {
  const own = ALL_ACTIONS.filter((a) => keys[a]);
  if (!own.length) return 'As de sempre';
  const parts = own.slice(0, 3).map((a) => `${ACTIONS[a].word.replace('!', '')} ${keyLabel(keys[a]!)}`);
  return own.length > 3 ? `${parts.join(' · ')} e mais ${own.length - 3}` : parts.join(' · ');
}
