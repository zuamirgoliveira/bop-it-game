import { useEffect, useRef, useState } from 'react';
import { ACTIONS, CLASSIC_POOL, EXTRAS, type Action } from '../engine/actions';
import { assignKey, clearKey, keyLabel, keyOf, keysOf, type Keys } from '../engine/keys';
import { runner } from '../engine/runner';
import { Dialog } from './Dialog';
import { Icon } from './Icon';
import { PieceIcon } from './PieceIcon';

/** Quanto tempo a linha da peça fica acesa depois de receber a tecla. */
const GOT_MS = 900;

/**
 * "Teclas e acionadores de Ana" (keys.ts): a tecla de cada peça. Trocar e apertar o acionador
 * (ou a tecla): a linha acende e a peça faz o som dela, o que também serve para conferir qual
 * tecla cada acionador manda. Pronto devolve as teclas; o perfil só é gravado no Pronto do editor.
 */
export function KeysDialog({
  name,
  keys,
  onDone,
  onCancel,
}: {
  name: string;
  keys: Keys;
  onDone: (k: Keys) => void;
  onCancel: () => void;
}) {
  const [k, setK] = useState(keys);
  // a peça esperando a tecla
  const [listen, setListen] = useState<Action | null>(null);
  // a peça que acabou de receber a tecla (a linha acende)
  const [got, setGot] = useState<Action | null>(null);
  // a tecla recebida: o soltar dela também não chega ao botão (Espaço num botão clica ao soltar)
  const swallow = useRef<string | null>(null);

  useEffect(() => {
    // a primeira tecla que chegar é da peça: nem o botão em foco nem o Tab do diálogo a veem
    const down = (e: KeyboardEvent) => {
      if (!listen) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      if (e.key === 'Escape') return setListen(null);
      const key = keyOf(e);
      if (!key) return; // Tab: fica para navegar
      swallow.current = key;
      setK((x) => assignKey(x, listen, key));
      setListen(null);
      setGot(listen);
      void runner.ensureAudio().then((a) => a.actionSfx(listen, a.now, 0.7));
    };
    const up = (e: KeyboardEvent) => {
      if (!swallow.current || keyOf(e) !== swallow.current) return;
      swallow.current = null;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', down, true);
    window.addEventListener('keyup', up, true);
    return () => {
      window.removeEventListener('keydown', down, true);
      window.removeEventListener('keyup', up, true);
    };
  }, [listen]);

  useEffect(() => {
    if (!got) return;
    const t = setTimeout(() => setGot(null), GOT_MS);
    return () => clearTimeout(t);
  }, [got]);

  const row = (a: Action) => {
    const own = !!k[a];
    const list = keysOf(a, k);
    const waiting = listen === a;
    const word = ACTIONS[a].word;
    return (
      <li key={a} className={`keys-row ${got === a ? 'got' : ''} ${waiting ? 'waiting' : ''}`} data-action={a}>
        <span className={`keys-piece cmd-${a}`}>
          <PieceIcon action={a} /> {word}
        </span>
        <span className="keys-now">
          {waiting ? (
            <em>Aperte…</em>
          ) : list.length ? (
            list.map((x) => (
              <kbd key={x} className={own ? 'own' : ''}>
                {keyLabel(x)}
              </kbd>
            ))
          ) : (
            <em>sem tecla</em>
          )}
        </span>
        <span className="keys-acts">
          {/* o foco começa no Trocar do Bate!: um acionador que manda Espaço ou Enter, apertado
              antes da hora, começa a escolha em vez de fechar o diálogo no Pronto */}
          <button
            className="chip keys-change"
            aria-pressed={waiting}
            data-autofocus={a === CLASSIC_POOL[0] || undefined}
            onClick={() => setListen(waiting ? null : a)}
          >
            {waiting ? 'Cancelar' : 'Trocar'}
            <span className="sr-only"> a tecla de {word}</span>
          </button>
          {own && (
            <button
              className="chip keys-clear"
              aria-label={`${word}: voltar às teclas de sempre`}
              onClick={() => setK((x) => clearKey(x, a))}
            >
              <Icon name="fechar" />
            </button>
          )}
        </span>
      </li>
    );
  };

  const status = listen
    ? `Aperte a tecla ou o acionador de ${ACTIONS[listen].word}`
    : got && k[got]
      ? `${ACTIONS[got].word}: ${keyLabel(k[got]!)}`
      : '';

  return (
    <Dialog className="tune-card keys-card" labelledBy="keys-title" describedBy="keys-intro">
      <h2 id="keys-title">
        <Icon name="teclado" /> Teclas e acionadores de {name}
      </h2>
      <p className="tune-note" id="keys-intro">
        Acionadores e teclados mandam teclas para o tablet. Toque em Trocar e aperte o acionador da peça. Tab e Esc
        ficam para navegar.
      </p>
      <p className="sr-only" aria-live="polite">
        {status}
      </p>

      <div className="keys-scroll">
        <ul className="keys-list" aria-label="Peças do Clássico">
          {CLASSIC_POOL.map(row)}
        </ul>
        <h3 className="keys-sub">Peças do Ação</h3>
        <ul className="keys-list" aria-label="Peças do Ação">
          {EXTRAS.map(row)}
        </ul>
        {/* raro: fica no fim da lista, longe do Pronto */}
        <button className="btn2 keys-reset" disabled={!Object.keys(k).length} onClick={() => setK({})}>
          Voltar todas às de sempre
        </button>
        <p className="tune-note">
          Com o Acesso por interruptor do Android ligado, ele fica com as teclas: para jogar com elas, desligue-o.
        </p>
      </div>

      <div className="editor-foot">
        <button className="btn2" onClick={onCancel}>
          Cancelar
        </button>
        <button className="big" onClick={() => onDone(k)}>
          Pronto
        </button>
      </div>
    </Dialog>
  );
}
