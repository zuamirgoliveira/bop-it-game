import { useState } from 'react';
import { getSettings, saveSettings } from '../engine/storage';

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
    <div className="overlay" onClick={onClose}>
      <div className="card settings-card" role="dialog" aria-label="Configurações" onClick={(e) => e.stopPropagation()}>
        <header className="settings-head">
          <h2>🔧 Configurações</h2>
          <button className="chip" onClick={onClose} aria-label="Fechar">
            ✕
          </button>
        </header>

        <button
          className="settings-item"
          onClick={() => {
            saveSettings({ muted: !muted });
            setMuted(!muted);
          }}
        >
          <span>{muted ? '🔇' : '🔊'} Som</span>
          <span className={`switch ${muted ? '' : 'on'}`} />
        </button>

        <label className="settings-item column">
          <span>
            ⏱️ Atraso do som: <strong>{latency} ms</strong>
          </span>
          <input
            type="range"
            min={-100}
            max={300}
            step={10}
            value={latency}
            onChange={(e) => {
              const v = Number(e.target.value);
              saveSettings({ latencyMs: v });
              setLatency(v);
            }}
          />
        </label>

        <button className="settings-item" onClick={onRecord}>
          <span>🎤 Gravar voz</span>
          <span>›</span>
        </button>

        <button className="settings-item" onClick={onSensors}>
          <span>📡 Sensores</span>
          <span>›</span>
        </button>
      </div>
    </div>
  );
}
