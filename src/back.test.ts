import { describe, expect, it } from 'vitest';
import { BackResult, createBackStack } from './back';

/** Histórico falso: uma pilha de entradas e o `popstate` disparado à mão. */
function fakeHistory() {
  let onPop = () => {};
  const h = {
    entries: 1,
    pushState() {
      h.entries++;
    },
    back() {
      h.entries--;
      onPop(); // no navegador é assíncrono; aqui, na hora
    },
    /** O usuário aperta o Voltar. */
    press() {
      h.entries--;
      onPop();
    },
  };
  const stack = createBackStack(h, (fn) => (onPop = fn));
  return { h, stack };
}

describe('botão Voltar', () => {
  it('uma camada empilha uma entrada; o Voltar a fecha', () => {
    const { h, stack } = fakeHistory();
    let closed = false;
    stack.openLayer(() => {
      closed = true;
      return 'close';
    });
    expect(h.entries).toBe(2);
    h.press();
    expect(closed).toBe(true);
    expect(stack.depth).toBe(0);
    expect(h.entries).toBe(1);
  });

  it('a partida pede para ficar: a entrada volta e o próximo Voltar chama de novo', () => {
    const { h, stack } = fakeHistory();
    const calls: string[] = [];
    let next: BackResult = 'stay';
    stack.openLayer(() => {
      calls.push(next);
      return next;
    });
    h.press(); // pausa
    expect(h.entries).toBe(2);
    expect(stack.depth).toBe(1);
    next = 'close';
    h.press(); // sai
    expect(calls).toEqual(['stay', 'close']);
    expect(h.entries).toBe(1);
  });

  it('fechar pela interface tira a entrada do histórico sem chamar o Voltar', () => {
    const { h, stack } = fakeHistory();
    let called = false;
    const layer = stack.openLayer(() => {
      called = true;
      return 'close';
    });
    layer.close();
    layer.close(); // repetir não faz nada
    expect(called).toBe(false);
    expect(h.entries).toBe(1);
    expect(stack.depth).toBe(0);
  });

  it('camadas empilhadas dividem uma só entrada; o Voltar fecha a de cima', () => {
    const { h, stack } = fakeHistory();
    const closed: string[] = [];
    stack.openLayer(() => (closed.push('tela'), 'close'));
    stack.openLayer(() => (closed.push('diálogo'), 'close'));
    expect(h.entries).toBe(2);
    h.press();
    expect(closed).toEqual(['diálogo']);
    expect(h.entries).toBe(2); // a tela continua aberta
    h.press();
    expect(closed).toEqual(['diálogo', 'tela']);
    expect(h.entries).toBe(1);
  });

  it('trocar de camada (abrir a nova antes de fechar a velha) não mexe no histórico', () => {
    const { h, stack } = fakeHistory();
    const modal = stack.openLayer(() => 'close');
    stack.openLayer(() => 'close');
    modal.close();
    expect(h.entries).toBe(2);
    expect(stack.depth).toBe(1);
  });

  it('sem camadas, o Voltar não chama ninguém', () => {
    const { h, stack } = fakeHistory();
    h.press();
    expect(stack.depth).toBe(0);
  });
});
