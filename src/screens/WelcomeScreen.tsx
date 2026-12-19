import { Profile, newProfile, setActiveId, upsertProfiles } from '../engine/players';
import { ProfileEditor } from '../components/ProfileEditor';
import { useDialogLayer } from '../components/Dialog';
import { Icon } from '../components/Icon';

/**
 * Primeira abertura do app: quem vai jogar (cria um perfil ou joga sem) e, em seguida,
 * a primeira lição do Aprender (Bate!, Gira! e Puxa!, com o desafio no fim).
 */
export function WelcomeScreen({ onDone }: { onDone: () => void }) {
  const editor = useDialogLayer<Profile>();
  const save = (p: Profile) => {
    upsertProfiles([p]);
    setActiveId(p.id);
    // a tela seguinte abre a camada dela antes de o editor fechar a sua (botão Voltar)
    onDone();
    editor.hide();
  };

  return (
    <main className="welcome">
      <h1 className="logo">
        BA<span>TE!</span>
      </h1>
      <p className="welcome-hello">Olá! Vamos aprender a jogar?</p>
      <h2 className="welcome-ask">Quem vai jogar?</h2>
      <div className="welcome-actions">
        <button className="big" onClick={() => editor.show(newProfile([]))}>
          <Icon name="novoPerfil" /> Criar um perfil
        </button>
        <button className="btn2" onClick={onDone}>
          Jogar sem perfil
        </button>
      </div>
      <p className="welcome-note">O perfil guarda os recordes, as estrelas e o jeito de jogar de cada pessoa.</p>
      {editor.value && (
        <ProfileEditor
          key={editor.value.id}
          profile={editor.value}
          isNew
          onSave={save}
          onDelete={editor.hide}
          onCancel={editor.hide}
        />
      )}
    </main>
  );
}
