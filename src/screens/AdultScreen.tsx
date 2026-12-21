import { useState } from 'react';
import { Profile, deleteProfile, loadProfiles, newProfile, upsertProfiles } from '../engine/players';
import { flagOn, getSettings, saveSettings } from '../engine/storage';
import { forgetName } from '../engine/voices';
import { useDialogLayer } from '../components/Dialog';
import { ProfileEditor } from '../components/ProfileEditor';
import { PresetTag } from '../components/ProfilePicker';
import { SoundDialog } from '../components/SoundDialog';
import { CalibrateDialog } from '../components/CalibrateDialog';
import { ReportDialog } from '../components/ReportDialog';
import { WipeDialog } from '../components/WipeDialog';
import { Icon } from '../components/Icon';
import { tint } from '../look';

/**
 * Área dos adultos (entra segurando 3 s, nos Ajustes): som e vozes, perfis com o
 * relatório, a tela técnica dos sensores (oculta até o dono liberar: `bopit.tecnico` = '1',
 * `flagOn`) e, por último, apagar dados. Fica longe do toque da criança, sem pedir conta nem senha.
 */
export function AdultScreen({
  onExit,
  onRecord,
  onSensors,
}: {
  onExit: () => void;
  onRecord: () => void;
  onSensors: () => void;
}) {
  const sound = useDialogLayer<true>();
  const calibrate = useDialogLayer<true>();
  const report = useDialogLayer<true>();
  const wipe = useDialogLayer<true>();
  const editor = useDialogLayer<{ profile: Profile; isNew: boolean }>();
  const [profiles, setProfiles] = useState(loadProfiles);
  const [latency, setLatency] = useState(getSettings().latencyMs);

  const save = (p: Profile) => {
    setProfiles(upsertProfiles([p]));
    editor.hide();
  };
  const remove = (p: Profile) => {
    deleteProfile(p.id);
    void forgetName(p.id); // o nome gravado vai junto
    setProfiles(loadProfiles());
    editor.hide();
  };

  return (
    <main className="adult">
      <header className="hud">
        <button className="chip" onClick={onExit}>
          <Icon name="voltar" /> Voltar
        </button>
        <h2>
          <Icon name="cadeado" /> Área dos adultos
        </h2>
        <span className="hud-spacer" aria-hidden="true" />
      </header>

      {/* deitado, duas colunas (cada uma com a sua altura); em pé, uma, com o técnico e o apagar por último */}
      <div className="adult-grid">
        <div className="adult-col">
          <section className="adult-card" aria-labelledby="adult-sound">
            <h3 id="adult-sound">Som e vozes</h3>
            <button className="settings-item" onClick={() => sound.show(true)}>
              <span>
                <Icon name="volumes" /> Volumes e voz
              </span>
              <Icon name="abrir" />
            </button>
            <button className="settings-item" onClick={() => calibrate.show(true)}>
              <span>
                <Icon name="alvo" /> Acertar o ritmo <small className="settings-tech">tocando junto</small>
              </span>
              <Icon name="abrir" />
            </button>
            <label className="settings-item column">
              <span>
                <Icon name="cronometro" /> Ajuste fino do atraso: <strong>{latency} ms</strong>
              </span>
              <input
                type="range"
                min={-100}
                max={300}
                step={10}
                value={latency}
                aria-valuetext={`${latency} milissegundos`}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  saveSettings({ latencyMs: v });
                  setLatency(v);
                }}
              />
            </label>
            <button className="settings-item" onClick={onRecord}>
              <span>
                <Icon name="microfone" /> Gravar vozes <small className="settings-tech">comandos e nomes</small>
              </span>
              <Icon name="abrir" />
            </button>
          </section>

          {/* oculto em produção (pode confundir quem cuida do jogo): só com `bopit.tecnico` = '1' */}
          {flagOn('tecnico') && (
            <section className="adult-card adult-tech" aria-labelledby="adult-tech">
              <h3 id="adult-tech">Técnico</h3>
              <button className="settings-item" onClick={onSensors}>
                <span>
                  <Icon name="sensores" /> Sensores <small className="settings-tech">diagnóstico</small>
                </span>
                <Icon name="abrir" />
              </button>
            </section>
          )}
        </div>

        <div className="adult-col">
          <section className="adult-card adult-profiles" aria-labelledby="adult-profiles">
            <h3 id="adult-profiles">Perfis</h3>
            {profiles.length ? (
              <ul className="profile-list">
                {profiles.map((p) => (
                  <li key={p.id} className="profile-row">
                    {/* a linha inteira edita: alvo grande, sem um botãozinho ao lado */}
                    <button
                      className="profile-pick"
                      aria-label={`Editar ${p.name}`}
                      onClick={() => editor.show({ profile: p, isNew: false })}
                    >
                      <span className="profile-avatar" style={{ background: tint(p.color) }} aria-hidden="true">
                        {p.avatar}
                      </span>
                      <span className="profile-name">{p.name}</span>
                      <PresetTag p={p} />
                      <span className="profile-pencil" aria-hidden="true">
                        <Icon name="editar" />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="adult-empty">Nenhum perfil ainda.</p>
            )}
            <button className="btn2" onClick={() => editor.show({ profile: newProfile(profiles), isNew: true })}>
              <Icon name="mais" /> Novo perfil
            </button>
            <button className="settings-item" onClick={() => report.show(true)}>
              <span>
                <Icon name="relatorio" /> Relatório <small className="settings-tech">acertos e erros por peça</small>
              </span>
              <Icon name="abrir" />
            </button>
          </section>
        </div>

        {/* por último na grade e na leitura (em pé, depois do técnico; deitado, embaixo de Som e
            vozes, onde sobra altura): apagar é de adulto e com dupla checagem */}
        <section className="adult-card adult-wipe" aria-labelledby="adult-wipe">
          <h3 id="adult-wipe">Apagar dados</h3>
          <button className="settings-item" onClick={() => wipe.show(true)}>
            <span>
              <Icon name="apagar" /> Apagar dados <small className="settings-tech">vozes, perfis, pontuação</small>
            </span>
            <Icon name="abrir" />
          </button>
        </section>
      </div>

      {sound.value && <SoundDialog onClose={sound.hide} />}
      {calibrate.value && (
        <CalibrateDialog
          onUse={(ms) => {
            saveSettings({ latencyMs: ms });
            setLatency(ms);
            calibrate.hide();
          }}
          onClose={calibrate.hide}
        />
      )}
      {report.value && <ReportDialog onClose={report.hide} />}
      {wipe.value && <WipeDialog onClose={wipe.hide} onDone={() => setProfiles(loadProfiles())} />}
      {editor.value && (
        <ProfileEditor
          key={editor.value.profile.id}
          profile={editor.value.profile}
          isNew={editor.value.isNew}
          onSave={save}
          onDelete={() => remove(editor.value!.profile)}
          onCancel={editor.hide}
        />
      )}
    </main>
  );
}
