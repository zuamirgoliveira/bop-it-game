import { useState } from 'react';
import { ALL_ACTIONS } from '../engine/actions';
import { Mode } from '../engine/runner';
import { getBest } from '../engine/storage';
import { STICKERS, loadStickers } from '../engine/album';
import {
  Profile, deleteProfile, getActiveId, loadProfiles, loadStars, newProfile, setActiveId, upsertProfiles,
} from '../engine/players';
import { forgetName } from '../engine/voices';
import { SettingsModal } from '../components/SettingsModal';
import { LookDialog } from '../components/LookDialog';
import { ProfilePicker } from '../components/ProfilePicker';
import { ProfileEditor } from '../components/ProfileEditor';
import { useDialogLayer } from '../components/Dialog';
import { TogetherDialog, type TogetherKind } from '../components/TogetherDialog';
import { Icon } from '../components/Icon';
import { tint } from '../look';
import { Logo } from '../components/Logo';

/** "Jogar junto" ainda não liberado (decisão do dono, 20/12/2026): o botão só aparece com
 *  `bopit.junto` = '1' no localStorage (capturas e teste no tablet). */
function togetherOn(): boolean {
  try {
    return localStorage.getItem('bopit.junto') === '1';
  } catch {
    return false;
  }
}

export function Menu({
  onPlay,
  onPass,
  onAdult,
  onTutorial,
  onAlbum,
  onTogether,
}: {
  onPlay: (m: Mode) => void;
  onPass: () => void;
  /** "Jogar junto" (modo-jogo.md, "Entrada no menu"): o Revezamento ou o Cooperativo. */
  onTogether: (k: TogetherKind) => void;
  /** Área dos adultos (dos Ajustes, segurando 3 s). */
  onAdult: () => void;
  onTutorial: () => void;
  /** Álbum de figurinhas de quem joga. */
  onAlbum: () => void;
}) {
  // diálogos (fecham com o Voltar do Android)
  const settings = useDialogLayer<true>();
  const look = useDialogLayer<true>();
  const picker = useDialogLayer<true>();
  const editor = useDialogLayer<{ profile: Profile; isNew: boolean }>();
  const together = useDialogLayer<true>();
  /** Vai para outra tela: ela abre a camada dela antes de o diálogo fechar a sua. */
  const leaveTo = (go: () => void) => () => {
    go();
    settings.hide();
  };

  // perfil de quem joga nos modos solo (os recordes dos cards são dele)
  const [profiles, setProfiles] = useState(loadProfiles);
  const [activeId, setActive] = useState(getActiveId);
  const me = profiles.find((p) => p.id === activeId) ?? null;
  // lições do Aprender com ⭐ e figurinhas do álbum (de quem joga)
  const stars = loadStars(activeId).length;
  const stickers = loadStickers(activeId).length;
  const pick = (id: string) => {
    setActiveId(id);
    setActive(id);
    picker.hide();
  };
  const save = (p: Profile, isNew: boolean) => {
    setProfiles(upsertProfiles([p]));
    editor.hide();
    if (isNew) pick(p.id); // perfil novo já entra jogando
  };
  const remove = (p: Profile) => {
    deleteProfile(p.id);
    void forgetName(p.id); // o nome gravado vai junto
    setProfiles(loadProfiles());
    setActive(getActiveId());
    editor.hide();
  };

  return (
    <main className="menu">
      <button
        className="profile-chip"
        onClick={() => picker.show(true)}
        aria-label={me ? `Quem joga: ${me.name}. Trocar` : 'Quem joga? Escolher perfil'}
      >
        <span className={`profile-avatar ${me ? '' : 'guest'}`} style={me ? { background: tint(me.color) } : undefined}>
          {me ? me.avatar : <Icon name="pessoa" />}
        </span>
        <span className="profile-chip-name">{me?.name ?? 'Quem joga?'}</span>
        <span aria-hidden="true">▾</span>
      </button>
      <button className="tool-btn" onClick={() => settings.show(true)} aria-label="Ajustes">
        <Icon name="ajustes" />
      </button>

      <Logo />

      <div className="modes">
        <button className="mode vox" onClick={() => onPlay('vox')}>
          <span className="mode-icon" aria-hidden="true">
            <Icon name="classico" />
          </span>
          <span className="mode-name">Clássico</span>
          <span className="mode-desc">3 peças</span>
          <Best value={getBest('vox')} />
        </button>
        {/* Modo Beat oculto até segunda revisão (o código do modo continua no motor). */}
        <button className="mode acao" onClick={() => onPlay('acao')}>
          <span className="mode-icon" aria-hidden="true">
            <Icon name="acao" />
          </span>
          <span className="mode-name">Ação</span>
          <span className="mode-desc">
            15 peças
            <br />
            mexe o tablet
          </span>
          <Best value={getBest('acao')} />
        </button>
        <button className="mode passa" onClick={onPass}>
          <span className="mode-icon" aria-hidden="true">
            <Icon name="grupo" />
          </span>
          <span className="mode-name">Passa!</span>
          <span className="mode-desc">2 a 4 pessoas</span>
        </button>
      </div>

      {/* o Aprender, o álbum de figurinhas (os números só aparecem depois da primeira) e o "Jogar junto" (oculto) */}
      <div className="menu-more">
        <button className="learn-btn" onClick={onTutorial}>
          <Icon name="aprender" /> Aprender os movimentos
          {stars > 0 && (
            <span className="learn-stars">
              <Icon name="estrela" filled />
              <span className="sr-only">, estrelas:</span> {stars} de {ALL_ACTIONS.length}
            </span>
          )}
        </button>
        {/* "Figurinhas", como no esboço aprovado do menu (proposta, 8.9) */}
        <button className="album-btn" onClick={onAlbum}>
          <Icon name="figurinha" /> Figurinhas
          {stickers > 0 && (
            <span className="album-btn-count">
              <span className="sr-only">:</span> {stickers} de {STICKERS.length}
            </span>
          )}
        </button>
        {/* os outros modos de jogar junto (o Passa! tem cartão próprio): Revezamento e Cooperativo;
            oculto até o dono liberar */}
        {togetherOn() && (
          <button className="together-btn" onClick={() => together.show(true)}>
            <Icon name="grupo" /> Jogar junto
          </button>
        )}
      </div>

      {settings.value && (
        <SettingsModal
          name={me?.name}
          onClose={settings.hide}
          onLook={() => {
            // o diálogo do tema abre por cima, e os Ajustes fecham (como no "Como <nome> joga")
            look.show(true);
            settings.hide();
          }}
          onTune={() => {
            // "Como <nome> joga": o editor do perfil ativo abre por cima, e os Ajustes fecham
            if (me) editor.show({ profile: me, isNew: false });
            settings.hide();
          }}
          onAdult={leaveTo(onAdult)}
        />
      )}
      {look.value && <LookDialog onClose={look.hide} />}
      {together.value && (
        <TogetherDialog
          onClose={together.hide}
          onPick={(k) => {
            // a tela de jogadores abre a camada dela antes de o diálogo fechar a sua
            onTogether(k);
            together.hide();
          }}
        />
      )}
      {picker.value && (
        <ProfilePicker
          profiles={profiles}
          activeId={activeId}
          onPick={pick}
          onNew={() => editor.show({ profile: newProfile(profiles), isNew: true })}
          onClose={picker.hide}
        />
      )}
      {editor.value && (
        <ProfileEditor
          key={editor.value.profile.id}
          profile={editor.value.profile}
          isNew={editor.value.isNew}
          onSave={(p) => save(p, editor.value!.isNew)}
          onDelete={() => remove(editor.value!.profile)}
          onCancel={editor.hide}
        />
      )}
    </main>
  );
}

/** Recorde do modo; some enquanto for 0 ("🏆 0" não diz nada a quem nunca jogou). */
function Best({ value }: { value: number }) {
  if (value <= 0) return null;
  return (
    <span className="mode-best">
      <Icon name="trofeu" />
      <span className="sr-only">Recorde:</span> {value}
    </span>
  );
}
