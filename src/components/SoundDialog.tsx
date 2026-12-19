import { useState } from 'react';
import { Level, Settings, VoiceRate, getSettings, saveSettings } from '../engine/storage';
import { runner } from '../engine/runner';
import { isCalm } from '../look';
import { Dialog } from './Dialog';
import { Choice, Opt } from './TuneParts';
import { Icon } from './Icon';

type L = `${Level}`;
const MUSIC_OPTS: Opt<L>[] = [
  { value: '0', label: 'Desligada' },
  { value: '1', label: 'Baixa' },
  { value: '2', label: 'Média' },
  { value: '3', label: 'Alta' },
];
/** A voz dá os comandos: baixa, mas nunca desligada (para silêncio total, o Som desliga tudo). */
const VOICE_OPTS: Opt<L>[] = MUSIC_OPTS.slice(1);
const SFX_OPTS: Opt<L>[] = [
  { value: '0', label: 'Desligados' },
  { value: '1', label: 'Baixos' },
  { value: '2', label: 'Médios' },
  { value: '3', label: 'Altos' },
];
const SOFT_OPTS: Opt<'normal' | 'suave'>[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'suave', label: 'Suave', icon: 'suave' },
];
const RATE_OPTS: Opt<VoiceRate>[] = [
  { value: 'devagar', label: 'Devagar' },
  { value: 'normal', label: 'Normal' },
  { value: 'rapida', label: 'Rápida' },
];

/**
 * Volumes separados (música, voz, efeitos), som suave e velocidade da voz do Android.
 * Cada mudança vale na hora (e já no "Testar"); Pronto só fecha.
 */
export function SoundDialog({ onClose }: { onClose: () => void }) {
  const [s, setS] = useState(getSettings);
  const set = (p: Partial<Settings>) => {
    saveSettings(p);
    setS(getSettings());
    runner.applySound();
  };
  const lvl = (v: L) => Number(v) as Level;
  /** O tema Calmo traz o som suave (Tema e animações, nos Ajustes). */
  const calm = isCalm(s);

  return (
    <Dialog className="tune-card sound-card" labelledBy="sound-title">
      <h2 id="sound-title">
        <Icon name="volumes" /> Volumes e voz
      </h2>

      <div className="tune-cols">
        <section className="tune-col" aria-labelledby="sound-vol">
          <h3 id="sound-vol">Volume</h3>
          <Choice id="sound-music" label="Música (a batida)" value={`${s.music}`} options={MUSIC_OPTS} onChange={(v) => set({ music: lvl(v) })} />
          <Choice id="sound-voice" label="Voz (os comandos)" value={`${s.voice}`} options={VOICE_OPTS} onChange={(v) => set({ voice: lvl(v) })} />
          <Choice id="sound-sfx" label="Efeitos (peças, erro, festa)" value={`${s.sfx}`} options={SFX_OPTS} onChange={(v) => set({ sfx: lvl(v) })} />
        </section>

        <section className="tune-col" aria-labelledby="sound-kind">
          <h3 id="sound-kind">Som e voz</h3>
          <Choice
            id="sound-soft"
            label="Jeito do som"
            value={s.soft || calm ? 'suave' : 'normal'}
            options={SOFT_OPTS}
            onChange={(v) => set({ soft: v === 'suave' })}
            locked={calm}
            hint={calm ? 'No tema Calmo, o som fica sempre suave.' : 'Suave: erro sem buzina, comemoração curta e volume menor.'}
          />
          <Choice
            id="sound-rate"
            label="Velocidade da voz do Android"
            value={s.voiceRate}
            options={RATE_OPTS}
            onChange={(voiceRate) => set({ voiceRate })}
            hint="Vale para os comandos sem voz gravada."
          />
        </section>
      </div>

      <div className="editor-foot">
        <button
          className="btn2"
          onClick={async () => {
            const audio = await runner.ensureAudio();
            audio.preview();
          }}
        >
          <Icon name="som" /> Testar
        </button>
        <button className="big" data-autofocus onClick={onClose}>
          Pronto
        </button>
      </div>
    </Dialog>
  );
}
