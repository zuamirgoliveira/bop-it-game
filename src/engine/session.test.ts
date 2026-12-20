import { describe, expect, it } from 'vitest';
import { PassSession, ROUNDS_TO_WIN, RelaySession } from './session';
import type { Player } from './players';

const mk = (n: number): Player[] =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `J${i}`, avatar: '🦁', color: '#fff', help: 'nenhuma' }));

describe('PassSession', () => {
  it('passa a vez em ordem e volta ao primeiro', () => {
    const s = new PassSession(mk(3));
    expect([s.pass().id, s.pass().id, s.pass().id]).toEqual(['p1', 'p2', 'p0']);
  });

  it('diz quem recebe o tablet no próximo "Passa!" sem mudar a vez, pulando quem saiu', () => {
    const s = new PassSession(mk(3));
    expect(s.next.id).toBe('p1');
    expect(s.player.id).toBe('p0');
    s.pass(); // p1
    s.fail(); // p1 sai; a vez é de p2
    expect(s.player.id).toBe('p2');
    expect(s.next.id).toBe('p0');
  });

  it('conta acertos de quem está na vez', () => {
    const s = new PassSession(mk(2));
    s.hit();
    s.pass();
    s.hit();
    s.hit();
    expect(s.hits).toEqual({ p0: 1, p1: 2 });
    expect(s.total).toBe(3);
  });

  it('3–4 jogadores: quem erra sai, a vez pula quem saiu e o último vence', () => {
    const s = new PassSession(mk(4));
    s.pass(); // p1
    expect(s.fail()).toMatchObject({ kind: 'out', out: { id: 'p1' }, next: { id: 'p2' } });
    expect(s.pass().id).toBe('p3');
    expect(s.pass().id).toBe('p0'); // pula p1
    expect(s.fail()).toMatchObject({ kind: 'out', out: { id: 'p0' }, next: { id: 'p2' } });
    const r = s.fail(); // p2 sai; sobra p3
    expect(r).toMatchObject({ kind: 'match', winner: { id: 'p3' } });
    // ranking: vencedor, depois quem saiu por último
    expect(s.ranking(mk(4)[3]).map((p) => p.id)).toEqual(['p3', 'p2', 'p0', 'p1']);
  });

  it('2 jogadores: melhor de 5, a próxima rodada começa com quem não errou', () => {
    const s = new PassSession(mk(2));
    expect(s.fail()).toMatchObject({ kind: 'round', winner: { id: 'p1' }, next: { id: 'p1' } });
    expect(s.player.id).toBe('p1');
    s.pass(); // p0 com o tablet
    expect(s.fail()).toMatchObject({ kind: 'round', winner: { id: 'p1' }, next: { id: 'p1' } });
    expect(s.round).toBe(3);
    // p1 erra duas vezes seguidas (a vez volta para p0 a cada rodada): p0 chega a 2...
    expect(s.fail()).toMatchObject({ kind: 'round', winner: { id: 'p0' }, next: { id: 'p0' } });
    s.pass(); // p1
    expect(s.fail()).toMatchObject({ kind: 'round', winner: { id: 'p0' }, next: { id: 'p0' } });
    // ...e p0 vence a 5ª rodada quando p1 erra de novo
    s.pass(); // p1
    const r = s.fail();
    expect(r).toMatchObject({ kind: 'match', winner: { id: 'p0' } });
    expect(s.wins.p0).toBe(ROUNDS_TO_WIN);
    expect(s.wins.p1).toBe(2);
  });
});

describe('RelaySession', () => {
  it('cada um joga na sua vez, na ordem da lista, e o último fecha a partida', () => {
    const s = new RelaySession(mk(3));
    expect(s.player.id).toBe('p0');
    expect(s.finish(4)).toEqual({ kind: 'next', done: s.players[0], next: s.players[1] });
    expect(s.player.id).toBe('p1');
    expect(s.finish(7)).toEqual({ kind: 'next', done: s.players[1], next: s.players[2] });
    expect(s.finish(2)).toEqual({ kind: 'match', done: s.players[2] });
    expect(s.scores).toEqual({ p0: 4, p1: 7, p2: 2 });
    expect(s.total).toBe(13);
  });

  it('classifica pelos pontos; no empate, fica na frente quem jogou antes', () => {
    const s = new RelaySession(mk(4));
    for (const n of [3, 9, 3, 1]) s.finish(n);
    expect(s.ranking().map((p) => p.id)).toEqual(['p1', 'p0', 'p2', 'p3']);
  });

  it('empate divide o lugar (1º, 1º, 3º), e ninguém fica sem lugar', () => {
    const a = new RelaySession(mk(3));
    for (const n of [5, 5, 2]) a.finish(n);
    expect(a.places()).toEqual({ p0: 1, p1: 1, p2: 3 });
    const b = new RelaySession(mk(3));
    for (const n of [6, 1, 1]) b.finish(n);
    expect(b.places()).toEqual({ p0: 1, p1: 2, p2: 2 });
    const c = new RelaySession(mk(2));
    for (const n of [0, 0]) c.finish(n);
    expect(c.places()).toEqual({ p0: 1, p1: 1 });
  });
});
