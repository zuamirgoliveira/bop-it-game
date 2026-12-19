import { describe, expect, it } from 'vitest';
import { ALL_ACTIONS, CLASSIC_POOL } from './actions';
import { LESSON_GROUPS, TRAIL, afterGroup, groupOf, hasDrill } from './lessons';

describe('trilha do Aprender', () => {
  it('tem cada uma das 15 peças uma vez só', () => {
    expect(TRAIL).toHaveLength(ALL_ACTIONS.length);
    expect(new Set(TRAIL)).toEqual(new Set(ALL_ACTIONS));
  });

  it('começa pelas peças do Clássico (o minidesafio delas usa o tabuleiro do Clássico)', () => {
    expect(LESSON_GROUPS[0].actions).toEqual(CLASSIC_POOL);
  });

  it('cabe na tela: no máximo 4 lições por grupo', () => {
    for (const g of LESSON_GROUPS) expect(g.actions.length).toBeLessThanOrEqual(4);
  });

  it('minidesafio só em grupo com 2 peças ou mais; depois dele, a 1ª lição do grupo seguinte', () => {
    expect(LESSON_GROUPS.filter(hasDrill).map((g) => g.id)).toEqual(['classico', 'tocar', 'arrastar', 'mexer']);
    expect(afterGroup(groupOf('pull'))).toBe('selfie');
    expect(afterGroup(groupOf('saw'))).toBe('shout');
    expect(afterGroup(groupOf('shout'))).toBeNull();
  });
});
