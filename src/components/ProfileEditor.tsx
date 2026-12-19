import { useState } from 'react';
import { AVATARS, COLORS, COLOR_NAMES, NAME_MAX, Profile } from '../engine/players';
import { PRESETS, PRESET_ORDER, adaptSummary, applyPreset, presetOf, tuningOf, tuningSummary } from '../engine/tuning';
import { Dialog, useDialogLayer } from './Dialog';
import { HoldButton } from './HoldButton';
import { PiecesDialog } from './PiecesDialog';
import { Check } from './TempoExtra';
import { TuneDialog } from './TuneDialog';
import { Glyph, Icon } from './Icon';
import { tint } from '../look';

/**
 * Criar ou editar um perfil: quem é (nome, bicho, cor), peças e gestos (adaptações) e
 * como joga (Começando, Normal, Desafio ou ajustes finos). Apagar exige segurar (a criança
 * não apaga o perfil do irmão sem querer).
 */
export function ProfileEditor({
  profile,
  isNew,
  onSave,
  onDelete,
  onCancel,
}: {
  profile: Profile;
  isNew: boolean;
  onSave: (p: Profile) => void;
  onDelete: () => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(profile);
  const set = (p: Partial<Profile>) => setDraft((d) => ({ ...d, ...p }));
  const tune = useDialogLayer<true>();
  const pieces = useDialogLayer<true>();
  const preset = presetOf(draft);
  const who = draft.name.trim() || profile.name;

  return (
    <>
      <Dialog className="profile-editor" labelledBy="editor-title">
        <h2 id="editor-title">
          <span className="profile-avatar" style={{ background: tint(draft.color) }} aria-hidden="true">
            {draft.avatar}
          </span>
          {isNew ? 'Novo perfil' : `Perfil de ${profile.name}`}
        </h2>

        <div className="editor-who">
          <label className="editor-name">
            <span>Nome</span>
            <input
              className="pass-name"
              value={draft.name}
              maxLength={NAME_MAX}
              onFocus={(e) => e.target.select()}
              onChange={(e) => set({ name: e.target.value })}
            />
          </label>

          <div className="avatar-grid" role="group" aria-label="Bicho">
            {AVATARS.map((a) => (
              <button key={a} className={draft.avatar === a ? 'on' : ''} aria-pressed={draft.avatar === a} onClick={() => set({ avatar: a })}>
                {draft.avatar === a && <Check />}
                {a}
              </button>
            ))}
          </div>

          <div className="color-row" role="group" aria-label="Cor">
            {COLORS.map((c) => (
              <button
                key={c}
                className={draft.color === c ? 'on' : ''}
                style={{ background: tint(c) }}
                aria-label={COLOR_NAMES[c]}
                aria-pressed={draft.color === c}
                onClick={() => set({ color: c })}
              >
                {draft.color === c && <Check />}
              </button>
            ))}
          </div>

          {/* adaptações: não mudam com a predefinição */}
          <button className="preset" aria-haspopup="dialog" onClick={() => pieces.show(true)}>
            <span className="preset-icon" aria-hidden="true">
              <Icon name="mao" />
            </span>
            <span className="preset-text">
              <strong>Peças e gestos</strong>
              <small>{adaptSummary(draft)}</small>
            </span>
          </button>
        </div>

        <section className="editor-how" aria-labelledby="how-title">
          <h3 id="how-title">Como {who} joga</h3>
          {PRESET_ORDER.map((id) => {
            const pr = PRESETS[id];
            return (
              <button key={id} className={`preset ${preset === id ? 'on' : ''}`} aria-pressed={preset === id} onClick={() => set(applyPreset(draft, id))}>
                {preset === id && <Check />}
                <span className="preset-icon" aria-hidden="true">
                  <Glyph icon={pr.icon} />
                </span>
                <span className="preset-text">
                  <strong>{pr.label}</strong>
                  <small>{pr.desc}</small>
                </span>
              </button>
            );
          })}
          {/* ajustes que não batem com nenhuma predefinição aparecem aqui, escolhidos */}
          <button className={`preset ${preset ? '' : 'on'}`} aria-haspopup="dialog" onClick={() => tune.show(true)}>
            {!preset && <Check />}
            <span className="preset-icon" aria-hidden="true">
              <Icon name="ajustes" />
            </span>
            <span className="preset-text">
              <strong>{preset ? 'Ajustes finos' : 'Personalizado'}</strong>
              <small>{preset ? 'Velocidade, tempo para responder, brilho…' : tuningSummary(draft)}</small>
            </span>
          </button>
        </section>

        <div className="editor-foot">
          <button className="btn2" onClick={onCancel}>
            Cancelar
          </button>
          <button className="big" onClick={() => onSave({ ...draft, name: who })}>
            Pronto
          </button>
        </div>
        {/* apagar fica numa linha própria, longe do Pronto */}
        {!isNew && (
          <HoldButton className="btn-danger editor-delete" onDone={onDelete}>
            <Icon name="apagar" /> Apagar perfil
          </HoldButton>
        )}
      </Dialog>

      {/* fora do cartão do editor: cada diálogo prende o Tab no seu */}
      {tune.value && (
        <TuneDialog
          name={who}
          help={draft.help}
          tune={tuningOf(draft)}
          onCancel={tune.hide}
          onDone={(help, t) => {
            set({ help, tune: t });
            tune.hide();
          }}
        />
      )}
      {pieces.value && (
        <PiecesDialog
          name={who}
          tune={tuningOf(draft)}
          onCancel={pieces.hide}
          onDone={(t) => {
            set({ tune: { ...tuningOf(draft), ...t } });
            pieces.hide();
          }}
        />
      )}
    </>
  );
}
