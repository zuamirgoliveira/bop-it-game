import type { Profile } from '../engine/players';
import { Dialog } from './Dialog';
import { Check } from './TempoExtra';
import { Emoji } from './a11y';

/** "Quem vai jogar?": escolhe o perfil dos modos solo, cria um novo ou edita (✎). */
export function ProfilePicker({
  profiles,
  activeId,
  onPick,
  onEdit,
  onNew,
  onClose,
}: {
  profiles: Profile[];
  activeId: string;
  onPick: (id: string) => void;
  onEdit: (p: Profile) => void;
  onNew: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog className="profiles-card" labelledBy="profiles-title" onBackdrop={onClose}>
      <header className="settings-head">
        <h2 id="profiles-title">Quem vai jogar?</h2>
        <button className="chip" onClick={onClose} aria-label="Fechar">
          ✕
        </button>
      </header>

      <ul className="profile-list">
        {profiles.map((p) => (
          <li key={p.id} className="profile-row">
            <button className={`profile-pick ${p.id === activeId ? 'on' : ''}`} aria-pressed={p.id === activeId} onClick={() => onPick(p.id)}>
              {p.id === activeId && <Check />}
              <span className="profile-avatar" style={{ background: p.color }} aria-hidden="true">
                {p.avatar}
              </span>
              <span className="profile-name">{p.name}</span>
            </button>
            <button className="chip profile-edit" aria-label={`Editar ${p.name}`} onClick={() => onEdit(p)}>
              ✎
            </button>
          </li>
        ))}
        <li className="profile-row">
          <button className={`profile-pick ${activeId ? '' : 'on'}`} aria-pressed={!activeId} onClick={() => onPick('')}>
            {!activeId && <Check />}
            <span className="profile-avatar guest" aria-hidden="true">
              👤
            </span>
            <span className="profile-name">Sem perfil</span>
          </button>
        </li>
      </ul>

      <button className="btn2" onClick={onNew}>
        <Emoji>＋</Emoji> Novo perfil
      </button>
    </Dialog>
  );
}
