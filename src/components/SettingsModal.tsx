import { useState } from 'react';
import { getSettings, saveSettings } from '../engine/storage';
import { runner } from '../engine/runner';
import { setNarrate } from '../narrate';
import { Dialog } from './Dialog';
import { HoldButton } from './HoldButton';
import { Icon } from './Icon';

/**
 * Ajustes (🔧): o que qualquer pessoa pode mudar (som, botões narrados, tema e animações, como o
 * perfil ativo joga) e a entrada da Área dos adultos, que só abre segurando 3 s.
 */
export function SettingsModal({
  name,
  onClose,
  onLook,
  onTune,
  onAdult,
}: {
  /** Nome do perfil ativo (sem perfil, não há "Como <nome> joga"). */
  name?: string;
  onClose: () => void;
  onLook: () => void;
  onTune: () => void;
  onAdult: () => void;
}) {
  const [muted, setMuted] = useState(getSettings().muted);
  const [narrate, setNarrateOn] = useState(getSettings().narrate);

  return (
    <Dialog className="settings-card" labelledBy="settings-title" onBackdrop={onClose}>
      <header className="settings-head">
        <h2 id="settings-title">
          <Icon name="ajustes" /> Ajustes
        </h2>
        <button className="chip" onClick={onClose} aria-label="Fechar">
          <Icon name="fechar" />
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
          <Icon name={muted ? 'mudo' : 'som'} /> Som
        </span>
        {/* o estado também por escrito, não só pela cor do interruptor */}
        <span className="switch-wrap">
          {muted ? 'Desligado' : 'Ligado'}
          <span className={`switch ${muted ? '' : 'on'}`} />
        </span>
      </button>

      {/* menus narrados (narrate.ts): do aparelho, como o tema */}
      <button
        className="settings-item"
        role="switch"
        aria-checked={narrate}
        aria-label="Narrar botões"
        aria-describedby="narrate-hint"
        onClick={() => {
          saveSettings({ narrate: !narrate });
          setNarrate(!narrate);
          setNarrateOn(!narrate);
          if (!narrate) runner.narrate('Narrar botões, ligado. Segure um botão para ouvir o nome dele.', null);
        }}
      >
        <span className="settings-label">
          <span>
            <Icon name="ouvido" /> Narrar botões
          </span>
          <small id="narrate-hint">
            {narrate && muted ? 'Com o som desligado, não fala' : 'Segure um botão para ouvir o nome dele'}
          </small>
        </span>
        <span className="switch-wrap">
          {narrate ? 'Ligado' : 'Desligado'}
          <span className={`switch ${narrate ? 'on' : ''}`} />
        </span>
      </button>

      <button className="settings-item" onClick={onLook}>
        <span>
          <Icon name="paleta" /> Tema e animações
        </span>
        <Icon name="abrir" />
      </button>

      {name && (
        <button className="settings-item tune-me" onClick={onTune}>
          <span>
            <Icon name="ajustes" /> Como {name} joga
          </span>
          <Icon name="abrir" />
        </button>
      )}

      {/* volumes, ritmo, vozes, perfis e sensores: só segurando, longe do toque da criança */}
      <HoldButton ms={3000} ring className="settings-item adult-entry" onDone={onAdult}>
        <span>
          <Icon name="cadeado" /> Área dos adultos
        </span>
      </HoldButton>
    </Dialog>
  );
}
