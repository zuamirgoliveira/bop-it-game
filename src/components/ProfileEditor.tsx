import { useState } from 'react';
import { AVATARS, COLORS, COLOR_NAMES, NAME_MAX, Profile } from '../engine/players';
import { Dialog } from './Dialog';
import { HoldButton } from './HoldButton';
import { Check, TempoExtra } from './TempoExtra';
import { Emoji } from './a11y';

/**
 * Criar ou editar um perfil: nome, bicho, cor e tempo extra. Apagar exige segurar
 * (a criança não apaga o perfil do irmão sem querer).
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

  return (
    <Dialog className="profile-editor" labelledBy="editor-title">
      <h2 id="editor-title">
        <span className="profile-avatar" style={{ background: draft.color }} aria-hidden="true">
          {draft.avatar}
        </span>
        {isNew ? 'Novo perfil' : `Perfil de ${profile.name}`}
      </h2>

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
            style={{ background: c }}
            aria-label={COLOR_NAMES[c]}
            aria-pressed={draft.color === c}
            onClick={() => set({ color: c })}
          >
            {draft.color === c && <Check />}
          </button>
        ))}
      </div>

      <TempoExtra value={draft.help} onChange={(help) => set({ help })} />

      <div className="editor-foot">
        <button className="btn2" onClick={onCancel}>
          Cancelar
        </button>
        <button className="big" onClick={() => onSave({ ...draft, name: draft.name.trim() || profile.name })}>
          Pronto
        </button>
      </div>
      {/* apagar fica numa linha própria, longe do Pronto */}
      {!isNew && (
        <HoldButton className="btn-danger editor-delete" onDone={onDelete}>
          <Emoji>🗑</Emoji> Apagar perfil
        </HoldButton>
      )}
    </Dialog>
  );
}
