import { useState } from 'react';
import { HELP, HELP_ORDER, Help } from '../engine/players';
import {
  Accel, BPM_STEP, Errors, Glow, LIVES, MAX_BPM_RANGE, START_BPM_RANGE, Tuning, responseSeconds,
} from '../engine/tuning';
import { Dialog } from './Dialog';
import { Check } from './TempoExtra';
import { Emoji } from './a11y';

const ACCEL_OPTS: Opt<Accel>[] = [
  { value: 'nao', label: 'Não' },
  { value: 'devagar', label: 'Devagar' },
  { value: 'normal', label: 'Normal' },
];
const EARLY_OPTS: Opt<'erro' | 'ignora'>[] = [
  { value: 'erro', label: 'É erro' },
  { value: 'ignora', label: 'Não conta' },
];
const GLOW_OPTS: Opt<Glow>[] = [
  { value: 'sempre', label: 'Sempre' },
  { value: 'novas', label: 'Só nas novas' },
  { value: 'nunca', label: 'Nunca' },
];
const HELP_OPTS: Opt<Help>[] = HELP_ORDER.map((h) => ({ value: h, label: HELP[h].label, icon: HELP[h].icon }));
/** "Sem fim" é o modo Tranquilo: errar nunca encerra (e não conta recorde). */
const ERRORS_OPTS: Opt<Errors>[] = [
  { value: 'acaba', label: 'Acaba' },
  { value: 'vidas', label: `${LIVES} vidas`, icon: '❤️' },
  { value: 'sem-fim', label: 'Sem fim' },
];

const secs = (s: number) => s.toFixed(1).replace('.', ',');

/**
 * Ajustes finos de um perfil ("Como Ana joga"), para o adulto. Cada linha diz o que muda;
 * a velocidade vem traduzida em segundos para responder. Pronto devolve os valores; o
 * perfil só é gravado no Pronto do editor.
 */
export function TuneDialog({
  name,
  help,
  tune,
  onDone,
  onCancel,
}: {
  name: string;
  help: Help;
  tune: Tuning;
  onDone: (help: Help, tune: Tuning) => void;
  onCancel: () => void;
}) {
  const [h, setH] = useState(help);
  const [t, setT] = useState(tune);
  const set = (p: Partial<Tuning>) => setT((x) => ({ ...x, ...p }));
  const fixed = t.accel === 'nao';

  return (
    <Dialog className="tune-card" labelledBy="tune-title">
      <h2 id="tune-title">
        <Emoji>⚙️</Emoji> Como {name} joga
      </h2>

      <div className="tune-cols">
        <section className="tune-col" aria-labelledby="tune-speed">
          <h3 id="tune-speed">Velocidade</h3>
          <Stepper
            id="tune-start"
            label="Velocidade no começo"
            value={t.startBpm}
            range={START_BPM_RANGE}
            // o máximo nunca fica abaixo do começo
            onChange={(v) => set({ startBpm: v, maxBpm: Math.max(t.maxBpm, v) })}
          />
          <Choice id="tune-accel" label="Fica mais rápido" value={t.accel} options={ACCEL_OPTS} onChange={(accel) => set({ accel })} />
          {!fixed && (
            <Stepper
              id="tune-max"
              label="Velocidade máxima"
              value={t.maxBpm}
              range={[Math.max(MAX_BPM_RANGE[0], t.startBpm), MAX_BPM_RANGE[1]]}
              onChange={(v) => set({ maxBpm: v })}
            />
          )}
          <p className="tune-time" aria-live="polite">
            Para responder: <strong>{secs(responseSeconds(t.startBpm, h))} s</strong> no começo
            {!fixed && (
              <>
                {' '}· <strong>{secs(responseSeconds(Math.max(t.startBpm, t.maxBpm), h))} s</strong> no máximo
              </>
            )}
          </p>
        </section>

        <section className="tune-col" aria-labelledby="tune-helps">
          <h3 id="tune-helps">Ajudas</h3>
          <Choice id="tune-help" label="Tempo extra" value={h} options={HELP_OPTS} onChange={setH} />
          <Choice
            id="tune-early"
            label="Tocar antes da hora"
            value={t.earlyOk ? 'ignora' : 'erro'}
            options={EARLY_OPTS}
            onChange={(v) => set({ earlyOk: v === 'ignora' })}
          />
          <Choice id="tune-glow" label="Peça pedida brilha" value={t.glow} options={GLOW_OPTS} onChange={(glow) => set({ glow })} />
          <Choice id="tune-errors" label="Quando errar" value={t.errors} options={ERRORS_OPTS} onChange={(errors) => set({ errors })} />
        </section>
      </div>

      <div className="editor-foot">
        <button className="btn2" onClick={onCancel}>
          Cancelar
        </button>
        <button className="big" data-autofocus onClick={() => onDone(h, t)}>
          Pronto
        </button>
      </div>
    </Dialog>
  );
}

interface Opt<T> {
  value: T;
  label: string;
  icon?: string;
}

/** Linha de opções: rótulo à esquerda, botões com ✓ na escolhida. */
function Choice<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: T;
  options: Opt<T>[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="tune-row">
      <span className="tune-label" id={id}>
        {label}
      </span>
      <div className="tune-opts" role="group" aria-labelledby={id}>
        {options.map((o) => (
          <button key={o.value} className={value === o.value ? 'on' : ''} aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
            {value === o.value && <Check />}
            {o.icon && <Emoji>{o.icon}</Emoji>} {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Número com − e + grandes (mais fácil que um controle deslizante para quem tem tremor). */
function Stepper({
  id,
  label,
  value,
  range: [min, max],
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  range: [number, number];
  onChange: (v: number) => void;
}) {
  const step = (d: number) => onChange(Math.min(max, Math.max(min, value + d)));
  // no limite, `aria-disabled` (e não `disabled`): o foco do teclado não cai fora do diálogo
  return (
    <div className="tune-row">
      <span className="tune-label" id={id}>
        {label}
      </span>
      <div className="stepper" role="group" aria-labelledby={id}>
        <button aria-label="Mais devagar" aria-disabled={value <= min} onClick={() => step(-BPM_STEP)}>
          −
        </button>
        <output aria-live="polite">{value}</output>
        <button aria-label="Mais rápido" aria-disabled={value >= max} onClick={() => step(BPM_STEP)}>
          +
        </button>
        <span className="stepper-unit">batidas por minuto</span>
      </div>
    </div>
  );
}
