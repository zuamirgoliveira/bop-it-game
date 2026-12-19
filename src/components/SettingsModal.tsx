import { useState } from 'react';
import { getSettings, saveSettings } from '../engine/storage';
import { runner } from '../engine/runner';
import { Dialog } from './Dialog';
import { Emoji } from './a11y';
import { HoldButton } from './HoldButton';

/**
 * Ajustes (🔧): o que qualquer pessoa pode mudar (som, como o perfil ativo joga) e a
 * entrada da Área dos adultos, que só abre segurando 3 s.
 */
export function SettingsModal({
  name,
  onClose,
  onTune,
  onAdult,
}: {
  /** Nome do perfil ativo (sem perfil, não há "Como <nome> joga"). */
  name?: string;
  onClose: () => void;
  onTune: () => void;
  onAdult: () => void;
}) {
  const [muted, setMuted] = useState(getSettings().muted);

  return (
    <Dialog className="settings-card" labelledBy="settings-title" onBackdrop={onClose}>
      <header className="settings-head">
        <h2 id="settings-title">
          <Emoji>🔧</Emoji> Ajustes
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
          runner.applySound();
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

      {name && (
        <button className="settings-item tune-me" onClick={onTune}>
          <span>
            <Emoji>⚙️</Emoji> Como {name} joga
          </span>
          <Emoji>›</Emoji>
        </button>
      )}

      {/* volumes, ritmo, vozes, perfis e sensores: só segurando, longe do toque da criança */}
      <HoldButton ms={3000} ring className="settings-item adult-entry" onDone={onAdult}>
        <span>
          <Emoji>🔒</Emoji> Área dos adultos
        </span>
      </HoldButton>
    </Dialog>
  );
}
