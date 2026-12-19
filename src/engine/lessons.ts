/**
 * Trilha do Aprender: lições agrupadas, estrelas e o minidesafio no fim de cada grupo.
 * Só dados e regras, sem React: a tela Aprender, a partida (minidesafio) e os testes usam.
 */

import type { Action } from './actions';

export interface LessonGroup {
  id: string;
  /** Nome na tela. */
  label: string;
  actions: Action[];
}

/**
 * As 3 peças do Clássico primeiro (é com elas que se começa a jogar) e depois as peças
 * extras do Ação, agrupadas pelo tipo de gesto. Até 4 lições por grupo: a grade do
 * Aprender cabe na tela assim.
 */
export const LESSON_GROUPS: LessonGroup[] = [
  { id: 'classico', label: 'Clássico', actions: ['bop', 'twist', 'pull'] },
  { id: 'tocar', label: 'Tocar', actions: ['selfie', 'pop', 'hammer', 'sing'] },
  { id: 'arrastar', label: 'Arrastar', actions: ['flick', 'golf', 'scrub'] },
  { id: 'mexer', label: 'Mexer o tablet', actions: ['drink', 'cradle', 'answer', 'saw'] },
  { id: 'voz', label: 'Voz', actions: ['shout'] },
];

/** Ordem das lições ("Próxima ▶"). */
export const TRAIL: Action[] = LESSON_GROUPS.flatMap((g) => g.actions);

/** Acertos na lição para ganhar a ⭐. */
export const STAR_HITS = 3;

/** Minidesafio: acertos seguidos, sem erro, para vencer. */
export const DRILL_HITS = 5;
/** Minidesafio: andamento fixo, bem devagar. */
export const DRILL_BPM = 60;

export const groupById = (id: string) => LESSON_GROUPS.find((g) => g.id === id) ?? null;
export const groupOf = (a: Action) => LESSON_GROUPS.find((g) => g.actions.includes(a))!;

/** Só grupos com 2 peças ou mais têm minidesafio (com uma, não há o que escolher). */
export const hasDrill = (g: LessonGroup) => g.actions.length >= 2;

/** Primeira lição depois do grupo (null no fim da trilha). */
export function afterGroup(g: LessonGroup): Action | null {
  const i = LESSON_GROUPS.findIndex((x) => x.id === g.id);
  return LESSON_GROUPS[i + 1]?.actions[0] ?? null;
}
