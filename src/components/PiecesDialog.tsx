import { useState } from 'react';
import { ACTIONS, CLASSIC_POOL, EXTRAS } from '../engine/actions';
import { keysSummary } from '../engine/keys';
import type { Tuning } from '../engine/tuning';
import { Dialog, useDialogLayer } from './Dialog';
import { KeysDialog } from './KeysDialog';
import { Check } from './TempoExtra';
import { Choice, Opt } from './TuneParts';
import { PieceIcon } from './PieceIcon';
import { Icon } from './Icon';

type Adapt = Pick<Tuning, 'oneTap' | 'blind' | 'touchOnly' | 'off' | 'fixedOrder' | 'keys'>;

type Gestures = 'normal' | 'toque' | 'olhar';
const GESTURE_OPTS: Opt<Gestures>[] = [
  { value: 'normal', label: 'Normais' },
  { value: 'toque', label: 'Um toque' },
  { value: 'olhar', label: 'Sem olhar' },
];
const GESTURE_HINT: Record<Gestures, string> = {
  normal: 'Cada peça tem o seu gesto: girar, puxar, tocar 2 vezes…',
  toque: 'Um toque: toda peça funciona com um toque, como o Bate!',
  olhar: 'Sem olhar: no Clássico, três faixas grandes, cada uma com o seu som, e o fim falado. Nas outras peças, um toque. Pause o TalkBack na partida.',
};
const MOTION_OPTS: Opt<'sim' | 'toque'>[] = [
  { value: 'sim', label: 'Sim' },
  { value: 'toque', label: 'Trocar por toque' },
];
const ORDER_OPTS: Opt<'sorteada' | 'fixa'>[] = [
  { value: 'sorteada', label: 'Sorteadas' },
  { value: 'fixa', label: 'Sempre na mesma ordem' },
];
const classics = CLASSIC_POOL.map((a) => ACTIONS[a].word).join(', ').replace(/, ([^,]*)$/, ' e $1');

/**
 * "Peças e gestos de Ana": adaptações que não mudam com Começando/Normal/Desafio.
 * Gestos de um toque, cartões no lugar de mexer o tablet, as teclas de acionadores e, no
 * Ação, quais peças extras entram e em que ordem. Pronto devolve os valores; o perfil só é
 * gravado no Pronto do editor.
 */
export function PiecesDialog({
  name,
  tune,
  onDone,
  onCancel,
}: {
  name: string;
  tune: Adapt;
  onDone: (t: Adapt) => void;
  onCancel: () => void;
}) {
  const [t, setT] = useState(tune);
  const set = (p: Partial<Adapt>) => setT((x) => ({ ...x, ...p }));
  const toggle = (a: (typeof EXTRAS)[number]) =>
    set({ off: t.off.includes(a) ? t.off.filter((x) => x !== a) : [...t.off, a] });
  const keys = useDialogLayer<true>();
  const gestures: Gestures = t.blind ? 'olhar' : t.oneTap ? 'toque' : 'normal';

  return (
    <>
      <Dialog className="tune-card pieces-card" labelledBy="pieces-title">
        <h2 id="pieces-title">
          <Icon name="mao" /> Peças e gestos de {name}
        </h2>

        <div className="tune-cols">
          <section className="tune-col" aria-labelledby="pieces-gestures">
            <h3 id="pieces-gestures">Gestos</h3>
            <Choice
              id="pieces-tap"
              label="Gestos das peças"
              value={gestures}
              options={GESTURE_OPTS}
              onChange={(v) => set({ oneTap: v !== 'normal', blind: v === 'olhar' })}
              hint={GESTURE_HINT[gestures]}
            />
            <Choice
              id="pieces-motion"
              label="Mexer o tablet"
              value={t.touchOnly ? 'toque' : 'sim'}
              options={MOTION_OPTS}
              onChange={(v) => set({ touchOnly: v === 'toque' })}
              hint="Por toque: Bebe!, Nina!, Atende!, Serra! e Grita! viram cartões de tocar."
            />
            <Choice
              id="pieces-order"
              label="Peças novas no Ação"
              value={t.fixedOrder ? 'fixa' : 'sorteada'}
              options={ORDER_OPTS}
              onChange={(v) => set({ fixedOrder: v === 'fixa' })}
            />
            <div className="tune-row">
              <span className="tune-label" id="pieces-keys">
                Teclas e acionadores
              </span>
              <button
                className="keys-entry"
                aria-haspopup="dialog"
                aria-label={`Teclas e acionadores: ${keysSummary(t.keys)}`}
                onClick={() => keys.show(true)}
              >
                <Icon name="teclado" />
                <span>{keysSummary(t.keys)}</span>
                <Icon name="abrir" />
              </button>
            </div>
          </section>

          <section className="tune-col" aria-labelledby="pieces-on">
            <h3 id="pieces-on">Peças no Ação</h3>
            <p className="tune-note">{classics} estão sempre no jogo. Peça desligada não aparece e não é pedida.</p>
            <div className="piece-toggles" role="group" aria-labelledby="pieces-on">
              {EXTRAS.map((a) => {
                const on = !t.off.includes(a);
                return (
                  <button key={a} className={on ? 'on' : ''} aria-pressed={on} onClick={() => toggle(a)}>
                    {on && <Check />}
                    <PieceIcon action={a} /> {ACTIONS[a].word}
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        <div className="editor-foot">
          <button className="btn2" onClick={onCancel}>
            Cancelar
          </button>
          <button className="big" data-autofocus onClick={() => onDone(t)}>
            Pronto
          </button>
        </div>
      </Dialog>

      {/* fora do cartão: cada diálogo prende o Tab no seu */}
      {keys.value && (
        <KeysDialog
          name={name}
          keys={t.keys}
          onCancel={keys.hide}
          onDone={(k) => {
            set({ keys: k });
            keys.hide();
          }}
        />
      )}
    </>
  );
}
