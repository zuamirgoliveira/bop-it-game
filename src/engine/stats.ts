import { ACTIONS, ALL_ACTIONS, Action } from './actions';
import type { FailReason } from './game';
import type { KV, Player } from './players';
import { Errors, tuningOf } from './tuning';

/**
 * Relatório local (Área dos adultos; proposta, seção 11): por perfil e por peça, acertos,
 * erros por motivo, tempo de reação, ajudas usadas e lições deixadas antes da ⭐. Nada sai
 * do aparelho: fica em `bopit.stats`, por id de perfil ('' = quem joga sem perfil).
 */
const KEY = 'bopit.stats';

export interface PieceStats {
  hits: number;
  /** Tocou esta peça antes de ouvir o comando. */
  early: number;
  /** Esta peça foi pedida e tocaram outra. */
  wrong: number;
  /** Esta peça foi pedida e o tempo acabou. */
  timeout: number;
  /** O que tocaram no lugar desta peça (erros de peça). */
  instead: Partial<Record<Action, number>>;
  /** Soma e quantidade dos tempos de reação nos acertos (ms). */
  reactMs: number;
  reactN: number;
}

export interface LessonStats {
  /** Visitas à lição no Aprender. */
  open: number;
  /** Visitas que chegaram à ⭐ (3 acertos). */
  done: number;
}

export type HelpUse = 'tempoExtra' | 'antesDaHora' | 'umToque' | 'semMexer' | 'vidas' | 'semFim';
export const HELP_USES: { id: HelpUse; label: string }[] = [
  { id: 'tempoExtra', label: 'Tempo extra' },
  { id: 'antesDaHora', label: 'Toque antes da hora não conta' },
  { id: 'umToque', label: 'Um toque' },
  { id: 'semMexer', label: 'Sem mexer o tablet' },
  { id: 'vidas', label: '3 vidas' },
  { id: 'semFim', label: 'Sem fim' },
];

export interface PlayerStats {
  /** Dia do primeiro registro (AAAA-MM-DD). */
  since: string;
  /** Partidas começadas (modos solo, Passa! e minidesafios). */
  games: number;
  pieces: Partial<Record<Action, PieceStats>>;
  /** Em quantas partidas cada ajuda estava ligada. */
  helps: Partial<Record<HelpUse, number>>;
  lessons: Partial<Record<Action, LessonStats>>;
}

export type Stats = Record<string, PlayerStats>;

// ---------- leitura e gravação ----------

const ls = (): KV | null => (typeof localStorage === 'undefined' ? null : localStorage);
const today = () => new Date().toISOString().slice(0, 10);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});

/** Só chaves conhecidas, com contagens válidas (um registro estragado não quebra a tela). */
function counts<K extends string>(v: unknown, keys: readonly K[]): Partial<Record<K, number>> {
  const o = obj(v);
  const out: Partial<Record<K, number>> = {};
  for (const k of keys) if (num(o[k])) out[k] = num(o[k]);
  return out;
}

const emptyPiece = (): PieceStats => ({ hits: 0, early: 0, wrong: 0, timeout: 0, instead: {}, reactMs: 0, reactN: 0 });
const emptyPlayer = (): PlayerStats => ({ since: today(), games: 0, pieces: {}, helps: {}, lessons: {} });

function normPlayer(v: unknown): PlayerStats {
  const o = obj(v);
  const pieces: Partial<Record<Action, PieceStats>> = {};
  const lessons: Partial<Record<Action, LessonStats>> = {};
  for (const a of ALL_ACTIONS) {
    const p = obj(obj(o.pieces)[a]);
    if (Object.keys(p).length)
      pieces[a] = {
        hits: num(p.hits), early: num(p.early), wrong: num(p.wrong), timeout: num(p.timeout),
        instead: counts(p.instead, ALL_ACTIONS), reactMs: num(p.reactMs), reactN: num(p.reactN),
      };
    const l = obj(obj(o.lessons)[a]);
    if (Object.keys(l).length) lessons[a] = { open: num(l.open), done: num(l.done) };
  }
  return {
    since: typeof o.since === 'string' ? o.since : today(),
    games: num(o.games),
    pieces,
    helps: counts(o.helps, HELP_USES.map((h) => h.id)),
    lessons,
  };
}

/** Tudo o que foi registrado, por perfil. */
export function loadStats(kv = ls()): Stats {
  try {
    const raw = obj(JSON.parse(kv?.getItem(KEY) ?? '{}'));
    return Object.fromEntries(Object.entries(raw).map(([who, s]) => [who, normPlayer(s)]));
  } catch {
    return {}; // armazenamento indisponível ou corrompido
  }
}

function save(all: Stats, kv: KV | null) {
  try {
    kv?.setItem(KEY, JSON.stringify(all));
  } catch {
    /* armazenamento indisponível */
  }
}

function update(who: string, kv: KV | null, fn: (s: PlayerStats) => void) {
  const all = loadStats(kv);
  const s = all[who] ?? emptyPlayer();
  fn(s);
  all[who] = s;
  save(all, kv);
}

const piece = (s: PlayerStats, a: Action) => (s.pieces[a] ??= emptyPiece());

// ---------- registros (o runner e o Aprender chamam) ----------

export function recordHit(who: string, a: Action, reactionSec: number, kv = ls()) {
  update(who, kv, (s) => {
    const p = piece(s, a);
    p.hits++;
    if (reactionSec >= 0 && reactionSec < 10) {
      p.reactMs += Math.round(reactionSec * 1000);
      p.reactN++;
    }
  });
}

/** Antes da hora conta na peça tocada; peça errada e tempo, na peça pedida. */
export function recordFail(who: string, reason: FailReason, expected?: Action, got?: Action, kv = ls()) {
  update(who, kv, (s) => {
    if (reason === 'early') {
      if (got) piece(s, got).early++;
      return;
    }
    if (!expected) return;
    const p = piece(s, expected);
    if (reason === 'timeout') p.timeout++;
    else {
      p.wrong++;
      if (got) p.instead[got] = (p.instead[got] ?? 0) + 1;
    }
  });
}

export function recordGame(who: string, helps: HelpUse[], kv = ls()) {
  update(who, kv, (s) => {
    s.games++;
    for (const h of helps) s.helps[h] = (s.helps[h] ?? 0) + 1;
  });
}

export function recordLesson(who: string, a: Action, kind: keyof LessonStats, kv = ls()) {
  update(who, kv, (s) => {
    const l = (s.lessons[a] ??= { open: 0, done: 0 });
    l[kind]++;
  });
}

/** Zera o relatório de uma pessoa (os outros ficam). */
export function clearStats(who: string, kv = ls()) {
  const all = loadStats(kv);
  delete all[who];
  save(all, kv);
}

/** Ajudas ligadas para quem joga; `errors` é o que vale na partida (o Passa! e o minidesafio acabam no erro). */
export function helpsOf(p: Player | null, errors: Errors): HelpUse[] {
  const t = tuningOf(p);
  const out: HelpUse[] = [];
  if ((p?.help ?? 'nenhuma') !== 'nenhuma') out.push('tempoExtra');
  if (t.earlyOk) out.push('antesDaHora');
  if (t.oneTap) out.push('umToque');
  if (t.touchOnly) out.push('semMexer');
  if (errors === 'vidas') out.push('vidas');
  if (errors === 'sem-fim') out.push('semFim');
  return out;
}

// ---------- resumo para a tela ----------

/** Mínimo de casos para uma frase do relatório (um erro só não diz nada). */
export const REPORT_MIN = 3;

export interface Summary {
  games: number;
  hits: number;
  early: number;
  wrong: number;
  timeout: number;
  errors: number;
  /** Reação média nos acertos (ms), ou null sem acertos. */
  reactMs: number | null;
  /** Frases do tipo "Martela! causa 40% dos erros por tempo." */
  highlights: string[];
}

const word = (a: Action) => ACTIONS[a].word;
const secs = (ms: number) => (ms / 1000).toFixed(1).replace('.', ',');

export function summarize(s: PlayerStats): Summary {
  const rows = ALL_ACTIONS.flatMap((a) => (s.pieces[a] ? [[a, s.pieces[a]!] as const] : []));
  const total = (f: (p: PieceStats) => number) => rows.reduce((n, [, p]) => n + f(p), 0);
  /** Peça com o maior valor (a primeira do catálogo, no empate). */
  const top = (f: (p: PieceStats) => number) =>
    rows.reduce<readonly [Action, number] | null>((best, [a, p]) => (f(p) > (best?.[1] ?? 0) ? [a, f(p)] : best), null);
  const hits = total((p) => p.hits);
  const early = total((p) => p.early);
  const wrong = total((p) => p.wrong);
  const timeout = total((p) => p.timeout);
  const reactN = total((p) => p.reactN);

  const highlights: string[] = [];
  const t = top((p) => p.timeout);
  if (t && timeout >= REPORT_MIN) highlights.push(`${word(t[0])} causa ${Math.round((t[1] / timeout) * 100)}% dos erros por tempo.`);
  const w = top((p) => p.wrong);
  if (w && wrong >= REPORT_MIN) {
    const [got, n] = (Object.entries(s.pieces[w[0]]!.instead) as [Action, number][]).sort((x, y) => y[1] - x[1])[0] ?? [];
    highlights.push(
      got ? `Quando o jogo pede ${word(w[0])}, toca ${word(got)} (${n} ${n === 1 ? 'vez' : 'vezes'}).` : `${word(w[0])} é a peça mais trocada.`,
    );
  }
  const e = top((p) => p.early);
  if (e && early >= REPORT_MIN) highlights.push(`${early} toques antes de ouvir o comando, mais na peça ${word(e[0])}.`);
  const slow = rows
    .filter(([, p]) => p.reactN >= REPORT_MIN)
    .reduce<readonly [Action, number] | null>((best, [a, p]) => {
      const avg = p.reactMs / p.reactN;
      return avg > (best?.[1] ?? 0) ? [a, avg] : best;
    }, null);
  if (slow) highlights.push(`Reação mais lenta: ${word(slow[0])}, ${secs(slow[1])} s em média.`);
  const left = ALL_ACTIONS.map((a) => [a, num((s.lessons[a]?.open ?? 0) - (s.lessons[a]?.done ?? 0))] as const).reduce(
    (best, x) => (x[1] > best[1] ? x : best),
  );
  if (left[1] >= 2) highlights.push(`Lição deixada antes da ⭐: ${word(left[0])} (${left[1]} vezes).`);

  return {
    games: s.games, hits, early, wrong, timeout, errors: early + wrong + timeout,
    reactMs: reactN ? Math.round(total((p) => p.reactMs) / reactN) : null,
    highlights,
  };
}
