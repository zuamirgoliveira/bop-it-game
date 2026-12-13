import { useState } from 'react';
import { Mode } from '../engine/runner';
import { getBest, getSettings, saveSettings } from '../engine/storage';

export function Menu({
  onPlay,
  onSensors,
  onRecord,
}: {
  onPlay: (m: Mode) => void;
  onSensors: () => void;
  onRecord: () => void;
}) {
  const [muted, setMuted] = useState(getSettings().muted);
  const [latency, setLatency] = useState(getSettings().latencyMs);

  return (
    <main className="menu">
      <h1 className="logo">
        BOP <span>IT!</span>
      </h1>

      <div className="modes">
        <button className="mode vox" onClick={() => onPlay('vox')}>
          <span className="mode-icon">🗣️</span>
          <span className="mode-name">Clássico</span>
          <span className="mode-best">🏆 {getBest('vox')}</span>
        </button>
        <button className="mode beat" onClick={() => onPlay('beat')}>
          <span className="mode-icon">🥁</span>
          <span className="mode-name">Beat</span>
          <span className="mode-best">🏆 {getBest('beat')}</span>
        </button>
      </div>

      <div className="settings">
        <button
          className="chip"
          onClick={() => {
            saveSettings({ muted: !muted });
            setMuted(!muted);
          }}
        >
          {muted ? '🔇 Som desligado' : '🔊 Som ligado'}
        </button>
        <label className="chip">
          Atraso {latency} ms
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
        <button className="chip" onClick={onRecord}>
          🎤 Gravar voz
        </button>
        <button className="chip" onClick={onSensors}>
          📡 Sensores
        </button>
      </div>
    </main>
  );
}
