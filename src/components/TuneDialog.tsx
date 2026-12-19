import { useState } from 'react';
import { SHUFFLE_EVERY } from '../engine/actions';
import { HELP, HELP_ORDER, Help } from '../engine/players';
import { Accel, Errors, Glow, LIVES, MAX_BPM_RANGE, START_BPM_RANGE, Tuning, responseSeconds } from '../engine/tuning';
import { Dialog } from './Dialog';
import { Choice, Opt, Stepper } from './TuneParts';
import { Icon } from './Icon';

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
  { value: 'vidas', label: `${LIVES} vidas`, icon: 'coracao' },
  { value: 'sem-fim', label: 'Sem fim' },
];
const BAR_OPTS: Opt<'sim' | 'nao'>[] = [
  { value: 'sim', label: 'Mostra' },
  { value: 'nao', label: 'Não mostra' },
];
/** Desafio: as peças mudam de lugar no tabuleiro de tempos em tempos. */
const SHUFFLE_OPTS: Opt<'sim' | 'nao'>[] = [
  { value: 'nao', label: 'Não' },
  { value: 'sim', label: `A cada ${SHUFFLE_EVERY} pontos` },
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
        <Icon name="ajustes" /> Como {name} joga
      </h2>

      <div className="tune-cols">
        <section className="tune-col" aria-labelledby="tune-speed">
          <h3 id="tune-speed">Velocidade e tempo</h3>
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
          {/* o Tempo extra logo acima do tempo para responder, que depende dele */}
          <Choice id="tune-help" label="Tempo extra" value={h} options={HELP_OPTS} onChange={setH} />
          {/* uma linha só: do tempo no começo ao tempo na velocidade máxima */}
          <p className="tune-time" aria-live="polite">
            Para responder: {!fixed && 'de '}
            <strong>{secs(responseSeconds(t.startBpm, h))} s</strong>
            {!fixed && (
              <>
                {' '}a <strong>{secs(responseSeconds(Math.max(t.startBpm, t.maxBpm), h))} s</strong>
              </>
            )}
          </p>
          <Choice
            id="tune-bar"
            label="Barra de tempo na partida"
            value={t.timeBar ? 'sim' : 'nao'}
            options={BAR_OPTS}
            onChange={(v) => set({ timeBar: v === 'sim' })}
          />
        </section>

        <section className="tune-col" aria-labelledby="tune-helps">
          <h3 id="tune-helps">Ajudas</h3>
          <Choice
            id="tune-early"
            label="Tocar antes da hora"
            value={t.earlyOk ? 'ignora' : 'erro'}
            options={EARLY_OPTS}
            onChange={(v) => set({ earlyOk: v === 'ignora' })}
          />
          <Choice id="tune-glow" label="Peça pedida brilha" value={t.glow} options={GLOW_OPTS} onChange={(glow) => set({ glow })} />
          <Choice
            id="tune-shuffle"
            label="Peças trocam de lugar"
            value={t.shuffle ? 'sim' : 'nao'}
            options={SHUFFLE_OPTS}
            onChange={(v) => set({ shuffle: v === 'sim' })}
          />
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
