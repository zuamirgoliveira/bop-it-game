/**
 * Botão Voltar do Android. As telas são estado do React, sem entradas no histórico:
 * sem isto, o Voltar fecharia o app de qualquer tela.
 *
 * Cada camada aberta por cima do menu (uma tela, um diálogo) se registra aqui. Enquanto
 * houver camadas, fica **uma** entrada nossa no topo do histórico; o Voltar a consome e
 * chama a camada de cima. Ela responde `close` (fecha) ou `stay` (fica: a partida só
 * pausa). Se ainda houver camadas, a entrada volta para o histórico.
 *
 * Abra e feche camadas nos próprios toques, não em efeitos do React: o StrictMode roda
 * os efeitos duas vezes em desenvolvimento e desencontraria o histórico.
 */
export type BackResult = 'close' | 'stay';

export interface HistoryLike {
  pushState(data: unknown, unused: string): void;
  back(): void;
}

export interface Layer {
  /** Fecha a camada pela interface (o Voltar não é chamado). */
  close(): void;
}

export function createBackStack(h: HistoryLike, listen: (onPop: () => void) => void) {
  const layers: { onBack: () => BackResult; open: boolean }[] = [];
  /** Há uma entrada nossa no topo do histórico? */
  let trapped = false;
  /** Quantos `popstate` vêm de um `history.back()` nosso (não são o Voltar). */
  let skip = 0;

  const trap = () => {
    if (trapped) return;
    h.pushState({ bate: true }, '');
    trapped = true;
  };

  listen(() => {
    trapped = false;
    if (skip > 0) {
      skip--;
      return;
    }
    const top = layers.at(-1);
    if (!top) return; // nenhuma camada: o Voltar segue o comportamento normal
    if (top.onBack() === 'close') {
      top.open = false;
      layers.pop();
    }
    if (layers.length) trap();
  });

  return {
    /** Abre uma camada. `onBack` decide o que o Voltar faz com ela. */
    openLayer(onBack: () => BackResult): Layer {
      const layer = { onBack, open: true };
      layers.push(layer);
      trap();
      return {
        close() {
          if (!layer.open) return;
          layer.open = false;
          layers.splice(layers.indexOf(layer), 1);
          // última camada fechada pela interface: tira a nossa entrada do histórico
          if (!layers.length && trapped) {
            trapped = false;
            skip++;
            h.back();
          }
        },
      };
    },
    /** Quantas camadas estão abertas (para testes). */
    get depth() {
      return layers.length;
    },
  };
}

const stack =
  typeof window !== 'undefined'
    ? createBackStack(window.history, (onPop) => window.addEventListener('popstate', onPop))
    : createBackStack({ pushState() {}, back() {} }, () => {});

export const openLayer = stack.openLayer;
