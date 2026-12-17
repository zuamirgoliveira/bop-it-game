import { useState } from 'react';
import { Mode } from '../engine/runner';
import { getBest } from '../engine/storage';
import { SettingsModal } from '../components/SettingsModal';

export function Menu({
  onPlay,
  onPass,
  onSensors,
  onRecord,
  onTutorial,
}: {
  onPlay: (m: Mode) => void;
  onPass: () => void;
  onSensors: () => void;
  onRecord: () => void;
  onTutorial: () => void;
}) {
  const [settings, setSettings] = useState(false);

  return (
    <main className="menu">
      <button className="tool-btn" onClick={() => setSettings(true)} aria-label="Configurações">
        🔧
      </button>

      <h1 className="logo">
        BA<span>TE!</span>
      </h1>

      <div className="modes">
        <button className="mode vox" onClick={() => onPlay('vox')}>
          <span className="mode-icon">🗣️</span>
          <span className="mode-name">Clássico</span>
          <span className="mode-best">🏆 {getBest('vox')}</span>
        </button>
        {/* Modo Beat oculto até segunda revisão (o código do modo continua no motor). */}
        <button className="mode acao" onClick={() => onPlay('acao')}>
          <span className="mode-icon">⚡</span>
          <span className="mode-name">Ação</span>
          <span className="mode-best">🏆 {getBest('acao')}</span>
        </button>
        <button className="mode passa" onClick={onPass}>
          <span className="mode-icon">👥</span>
          <span className="mode-name">Passa!</span>
          <span className="mode-best">2 a 4 jogadores</span>
        </button>
      </div>

      <button className="learn-btn" onClick={onTutorial}>
        🎓 Aprender os movimentos
      </button>

      {settings && (
        <SettingsModal onClose={() => setSettings(false)} onRecord={onRecord} onSensors={onSensors} />
      )}
    </main>
  );
}
