import type { Profile } from '../engine/players';
import { PRESETS, presetOf } from '../engine/tuning';
import { Dialog } from './Dialog';
import { Check } from './TempoExtra';
import { Glyph, Icon } from './Icon';
import { tint } from '../look';

/** Predefinição do perfil, para o adulto ver de longe como cada um joga. */
export function PresetTag({ p }: { p: Profile }) {
  const id = presetOf(p);
  return (
    <span className="profile-preset">
      <Glyph icon={id ? PRESETS[id].icon : 'ajustes'} /> {id ? PRESETS[id].label : 'Personalizado'}
    </span>
  );
}

/**
 * "Quem vai jogar?": escolhe o perfil dos modos solo ou cria um novo. Editar e apagar
 * ficam na Área dos adultos (e "Como <nome> joga", nos Ajustes, para o perfil ativo).
 */
export function ProfilePicker({
  profiles,
  activeId,
  onPick,
  onNew,
  onClose,
}: {
  profiles: Profile[];
  activeId: string;
  onPick: (id: string) => void;
  onNew: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog className="profiles-card" labelledBy="profiles-title" onBackdrop={onClose}>
      <header className="settings-head">
        <h2 id="profiles-title">Quem vai jogar?</h2>
        <button className="chip" onClick={onClose} aria-label="Fechar">
          <Icon name="fechar" />
        </button>
      </header>

      <ul className="profile-list">
        {profiles.map((p) => (
          <li key={p.id} className="profile-row">
            <button className={`profile-pick ${p.id === activeId ? 'on' : ''}`} aria-pressed={p.id === activeId} onClick={() => onPick(p.id)}>
              {p.id === activeId && <Check />}
              <span className="profile-avatar" style={{ background: tint(p.color) }} aria-hidden="true">
                {p.avatar}
              </span>
              <span className="profile-name">{p.name}</span>
              <PresetTag p={p} />
            </button>
          </li>
        ))}
        <li className="profile-row">
          <button className={`profile-pick ${activeId ? '' : 'on'}`} aria-pressed={!activeId} onClick={() => onPick('')}>
            {!activeId && <Check />}
            <span className="profile-avatar guest" aria-hidden="true">
              <Icon name="pessoa" />
            </span>
            <span className="profile-name">Sem perfil</span>
          </button>
        </li>
      </ul>

      <button className="btn2" onClick={onNew}>
        <Icon name="mais" /> Novo perfil
      </button>
    </Dialog>
  );
}
