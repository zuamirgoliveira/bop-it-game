import { useEffect, useRef, useState } from 'react';
import type { AudioEngine } from '../engine/audio';
import { CAL_BPM, CAL_LISTEN, CAL_LOOSE_MS, CAL_TAPS, Calibration, calibrate } from '../engine/calibrate';
import { getSettings, saveSettings } from '../engine/storage';
import { runner } from '../engine/runner';
import { Dialog } from './Dialog';
import { Icon } from './Icon';

const SPB = 60 / CAL_BPM;

type Phase =
  | { kind: 'intro' }
  /** `count`: 4…1 na escuta (0 antes da primeira batida); `done`: batidas de tocar que já passaram. */
  | { kind: 'run'; listening: boolean; count: number; done: number }
  | { kind: 'result'; cal: Calibration | null };

interface Run {
  audio: AudioEngine;
  stop: () => void;
  raf: number;
  taps: number[];
}

/**
 * Acertar o ritmo: 4 batidas para escutar e 8 para tocar junto; o atraso medido vira o
 * "atraso do som". O ajuste em milissegundos continua na Área dos adultos, como ajuste fino.
 */
export function CalibrateDialog({ onUse, onClose }: { onUse: (ms: number) => void; onClose: () => void }) {
  const [phase, setPhase] = useState<Phase>({ kind: 'intro' });
  const [muted, setMuted] = useState(getSettings().muted);
  const [pulse, setPulse] = useState(0);
  const run = useRef<Run | null>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const before = getSettings().latencyMs;

  const stop = () => {
    const r = run.current;
    if (!r) return;
    r.stop();
    cancelAnimationFrame(r.raf);
    run.current = null;
  };
  // fechar no meio (✕, Voltar): as batidas param
  useEffect(() => stop, []);
  // a cada fase, o foco vai para o botão principal (o de antes saiu da tela)
  useEffect(() => primary.current?.focus({ preventScroll: true }), [phase.kind, muted]);

  const start = async () => {
    stop();
    const audio = await runner.ensureAudio(); // dentro do toque: libera o áudio
    const t0 = audio.now + 0.6;
    const beats = Array.from({ length: CAL_LISTEN + CAL_TAPS }, (_, i) => t0 + i * SPB);
    const tapBeats = beats.slice(CAL_LISTEN);
    const r: Run = { audio, stop: audio.clicks(beats, CAL_LISTEN), raf: 0, taps: [] };
    run.current = r;
    let shown = '';
    const frame = () => {
      // o que se ouve agora, sem o ajuste antigo (é ele que se mede)
      const heard = audio.now - audio.outputLatency;
      // cada bolinha acende meia batida depois da sua batida: a tela não marca o tempo
      const done = tapBeats.filter((b) => heard > b + SPB / 2).length;
      if (done === CAL_TAPS) {
        stop();
        setPhase({ kind: 'result', cal: calibrate(tapBeats, r.taps, SPB) });
        return;
      }
      const i = Math.floor((heard - t0) / SPB);
      const listening = i < CAL_LISTEN;
      const count = listening && i >= 0 ? CAL_LISTEN - i : 0;
      const key = `${listening}-${count}-${done}`;
      if (key !== shown) {
        shown = key;
        setPhase({ kind: 'run', listening, count, done });
      }
      r.raf = requestAnimationFrame(frame);
    };
    r.raf = requestAnimationFrame(frame);
  };

  const tap = () => {
    const r = run.current;
    if (!r) return;
    r.taps.push(r.audio.now - r.audio.outputLatency);
    setPulse((p) => p + 1);
  };

  const unmute = () => {
    saveSettings({ muted: false });
    setMuted(false);
    runner.applySound();
  };

  return (
    <Dialog className="cal-card" labelledBy="cal-title">
      <header className="settings-head">
        <h2 id="cal-title">
          <Icon name="alvo" /> Acertar o ritmo
        </h2>
        <button className="chip" onClick={onClose} aria-label="Fechar">
          <Icon name="fechar" />
        </button>
      </header>

      {phase.kind === 'intro' && (
        <>
          <p>Escute 4 batidas. Depois, toque no botão junto com as 8 seguintes.</p>
          <p className="cal-note">Use o som de sempre do jogo: o mesmo alto-falante ou fone.</p>
          {muted && (
            <p className="cal-warn">
              O som está desligado.{' '}
              <button className="chip" onClick={unmute}>
                <Icon name="som" /> Ligar o som
              </button>
            </p>
          )}
          <button ref={primary} className="big" disabled={muted} onClick={start}>
            <Icon name="jogar" /> Começar
          </button>
        </>
      )}

      {phase.kind === 'run' && (
        <>
          <p className="cal-stage" aria-live="polite">
            {!phase.listening ? (
              <span className="cal-now">Agora! Toque junto</span>
            ) : phase.count ? (
              <span className="cal-count">{phase.count}</span>
            ) : (
              <span>Escute…</span>
            )}
          </p>
          <button
            ref={primary}
            className="cal-pad"
            data-no-narrate
            aria-label="Tocar junto com a batida"
            onPointerDown={tap}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
                e.preventDefault();
                tap();
              }
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            {pulse > 0 && <span key={pulse} className="cal-ripple" aria-hidden="true" />}
            <Icon name="toque" />
          </button>
          <div className="cal-dots" aria-hidden="true">
            {Array.from({ length: CAL_TAPS }, (_, i) => (
              <span key={i} className={i < phase.done ? 'on' : ''} />
            ))}
          </div>
          <button
            className="btn2"
            onClick={() => {
              stop();
              setPhase({ kind: 'intro' });
            }}
          >
            Parar
          </button>
        </>
      )}

      {phase.kind === 'result' && (
        <div className="cal-result">
          {phase.cal ? (
            <>
              <p className="cal-value">
                Atraso medido: <strong>{phase.cal.ms} ms</strong>
              </p>
              <p className="cal-note">Antes: {before} ms</p>
              {phase.cal.spread > CAL_LOOSE_MS && (
                <p className="cal-warn">Os toques variaram bastante. Se puder, tente de novo.</p>
              )}
            </>
          ) : (
            <>
              <p className="cal-value">Não deu para medir.</p>
              <p className="cal-note">Toque junto com cada batida, sem pular.</p>
            </>
          )}
          <div className="editor-foot cal-foot">
            {phase.cal ? (
              <>
                <button className="btn2" onClick={start}>
                  <Icon name="denovo" /> Tentar de novo
                </button>
                <button ref={primary} className="big" onClick={() => onUse(phase.cal!.ms)}>
                  Usar este
                </button>
              </>
            ) : (
              <button ref={primary} className="big" onClick={start}>
                <Icon name="denovo" /> Tentar de novo
              </button>
            )}
          </div>
        </div>
      )}
    </Dialog>
  );
}
