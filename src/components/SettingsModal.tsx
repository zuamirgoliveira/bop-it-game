import { useState } from 'react';
import { getSettings, saveSettings } from '../engine/storage';
import { Dialog } from './Dialog';
import { Emoji } from './a11y';
import { HoldButton } from './HoldButton';

export function SettingsModal({
  onClose,
  onRecord,
  onSensors,
}: {
  onClose: () => void;
  onRecord: () => void;
  onSensors: () => void;
}) {
  const [muted, setMuted] = useState(getSettings().muted);
  const [latency, setLatency] = useState(getSettings().latencyMs);

  return (
    <Dialog className="settings-card" labelledBy="settings-title" onBackdrop={onClose}>
        <header className="settings-head">
          <h2 id="settings-title">
            <Emoji>🔧</Emoji> Configurações
          </h2>
          <button className="chip" onClick={onClose} aria-label="Fechar">
            ✕
          </button>
        </header>

        <button
          className="settings-item"
          role="switch"
          aria-checked={!muted}
          aria-label="Som"
          onClick={() => {
            saveSettings({ muted: !muted });
            setMuted(!muted);
          }}
        >
          <span>
            <Emoji>{muted ? '🔇' : '🔊'}</Emoji> Som
          </span>
          {/* o estado também por escrito, não só pela cor do interruptor */}
          <span className="switch-wrap">
            {muted ? 'Desligado' : 'Ligado'}
            <span className={`switch ${muted ? '' : 'on'}`} />
          </span>
        </button>

        <label className="settings-item column">
          <span>
            <Emoji>⏱️</Emoji> Atraso do som: <strong>{latency} ms</strong>
          </span>
          <input
            type="range"
            min={-100}
            max={300}
            step={10}
            value={latency}
            aria-valuetext={`${latency} milissegundos`}
            onChange={(e) => {
              const v = Number(e.target.value);
              saveSettings({ latencyMs: v });
              setLatency(v);
            }}
          />
        </label>

        <button className="settings-item" onClick={onRecord}>
          <span>
            <Emoji>🎤</Emoji> Gravar voz
          </span>
          <Emoji>›</Emoji>
        </button>

        {/* tela técnica (calibração): só abre segurando, longe do toque da criança */}
        <HoldButton className="settings-item" onDone={onSensors}>
          <span>
            <Emoji>📡</Emoji> Sensores <small className="settings-tech">técnico</small>
          </span>
        </HoldButton>
    </Dialog>
  );
}
