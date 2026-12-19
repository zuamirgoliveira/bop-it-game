import { useEffect, useRef, useState } from 'react';
import { Action, VOICE_KEYS, VoiceKey, voiceWord } from '../engine/actions';
import { loadProfiles } from '../engine/players';
import { runner } from '../engine/runner';
import { RecKey, deleteVoice, getVoice, nameKey, processRecording, saveVoice, toBuffer } from '../engine/voices';
import { Dialog, useDialogLayer } from '../components/Dialog';
import { PieceIcon } from '../components/PieceIcon';
import { Icon } from '../components/Icon';
import { tint } from '../look';

const MAX_MS = 2000;
/** Fim da fala: depois de falar, 5 blocos de 4096 amostras (~0,4 s) em silêncio encerram a gravação. */
const QUIET_CHUNKS = 5;
/** Pico mínimo de um bloco para contar como fala. */
const SPEECH_PEAK = 0.05;
/** Abaixo desta fração do maior pico já ouvido, o bloco é silêncio. */
const QUIET_RATIO = 0.15;

type State = 'recording' | 'processing';

/** O que se grava: um comando (ou o "Passa!") ou o nome de um perfil. */
interface Item {
  key: RecKey;
  word: string;
  /** Comandos: a ação (a miniatura da peça); o "Passa!" não tem. */
  action?: Action;
  /** Comandos: a classe de cor da ação. */
  cls?: string;
  /** Nomes: o perfil, o bicho e a cor dele. */
  profile?: string;
  avatar?: string;
  color?: string;
}

const COMMANDS: Item[] = VOICE_KEYS.map((a) => ({
  key: a,
  word: voiceWord(a),
  action: a === 'pass' ? undefined : a,
  cls: `cmd-${a}`,
}));

/** Ícone do item: a miniatura da peça, o ícone do Passa! ou o bicho do perfil na cor dele. */
function ItemIcon({ it }: { it: Item }) {
  if (it.action) return <PieceIcon action={it.action} />;
  if (!it.profile) return <Icon name="grupo" />;
  return (
    <span className="voice-avatar" style={{ background: it.color && tint(it.color) }} aria-hidden="true">
      {it.avatar}
    </span>
  );
}

export function RecordScreen({ onExit }: { onExit: () => void }) {
  const [names] = useState<Item[]>(() =>
    loadProfiles().map((p) => ({ key: nameKey(p.id), word: p.name, avatar: p.avatar, profile: p.id, color: p.color })),
  );
  const items = [...COMMANDS, ...names];
  const [has, setHas] = useState<Partial<Record<RecKey, boolean>>>({});
  const [busy, setBusy] = useState<{ key: RecKey; state: State } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const stream = useRef<MediaStream | null>(null);
  /** Encerra a gravação em andamento (`save` = guardar o que foi gravado). */
  const recorder = useRef<((save: boolean) => void) | null>(null);
  const timer = useRef<number>();

  useEffect(() => {
    Promise.all(items.map(async (it) => [it.key, !!(await getVoice(it.key))] as const))
      .then((pairs) => setHas(Object.fromEntries(pairs)))
      .catch(() => setError('Não foi possível acessar o armazenamento do aparelho.'));
    return () => {
      clearTimeout(timer.current);
      recorder.current?.(false);
      recorder.current = null;
      stream.current?.getTracks().forEach((t) => t.stop());
    };
    // só na montagem: os perfis da lista não mudam com a tela aberta
  }, []);

  async function start(it: Item) {
    setError(null);
    const audio = await runner.ensureAudio();
    try {
      stream.current ??= await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: false },
      });
    } catch {
      setError('Permita o uso do microfone para gravar (ícone de cadeado na barra do navegador).');
      return;
    }
    // Captura PCM cru direto do microfone (sem MediaRecorder/codec → sem decodificação).
    const ctx = audio.ctx;
    const source = ctx.createMediaStreamSource(stream.current);
    const proc = ctx.createScriptProcessor(4096, 1, 1);
    const silent = ctx.createGain();
    silent.gain.value = 0; // o processador só roda se estiver ligado ao destino
    const chunks: Float32Array[] = [];
    // a gravação acaba sozinha quando a pessoa para de falar (ou em MAX_MS)
    let loudest = 0;
    let quiet = 0;
    proc.onaudioprocess = (e) => {
      const d = e.inputBuffer.getChannelData(0);
      chunks.push(new Float32Array(d));
      let peak = 0;
      for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
      loudest = Math.max(loudest, peak);
      quiet = loudest >= SPEECH_PEAK && peak < loudest * QUIET_RATIO ? quiet + 1 : 0;
      if (quiet >= QUIET_CHUNKS) stop();
    };
    source.connect(proc).connect(silent).connect(ctx.destination);

    recorder.current = async (save) => {
      source.disconnect();
      proc.disconnect();
      silent.disconnect();
      if (!save) return;
      setBusy({ key: it.key, state: 'processing' });
      try {
        const total = chunks.reduce((n, c) => n + c.length, 0);
        const raw = new Float32Array(total);
        let off = 0;
        for (const c of chunks) {
          raw.set(c, off);
          off += c.length;
        }
        const r = processRecording(raw, ctx.sampleRate);
        if (!r) {
          setError('Não deu para ouvir nada. Fale mais alto e perto do tablet!');
        } else {
          await saveVoice(it.key, r);
          if (it.profile) audio.names[it.profile] = toBuffer(ctx, r);
          else audio.voices[it.key as VoiceKey] = toBuffer(ctx, r);
          setHas((h) => ({ ...h, [it.key]: true }));
          void play(it);
        }
      } catch (e) {
        setError(`Erro ao salvar a gravação: ${e instanceof Error ? e.message : String(e)}`);
      }
      setBusy(null);
    };
    navigator.vibrate?.(30);
    setBusy({ key: it.key, state: 'recording' });
    timer.current = window.setTimeout(stop, MAX_MS);
  }

  function stop() {
    clearTimeout(timer.current);
    const finish = recorder.current;
    recorder.current = null;
    finish?.(true);
  }

  async function play(it: Item) {
    const audio = await runner.ensureAudio();
    if (it.profile) {
      // nomes só são carregados no Passa!: aqui, na primeira vez que se ouve
      if (!audio.names[it.profile]) {
        const r = await getVoice(it.key);
        if (r) audio.names[it.profile] = toBuffer(audio.ctx, r);
      }
      if (audio.names[it.profile]) audio.callName(it.profile, it.word, audio.now + 0.02);
    } else if (audio.voices[it.key as VoiceKey]) audio.voice(it.key as VoiceKey, audio.now + 0.02);
  }

  async function remove(it: Item) {
    await deleteVoice(it.key);
    if (it.profile) delete runner.audio?.names[it.profile];
    else delete runner.audio?.voices[it.key as VoiceKey];
    setHas((h) => ({ ...h, [it.key]: false }));
  }

  // apagar pede confirmação (o Voltar do Android cancela)
  const ask = useDialogLayer<Item>();
  const confirm = ask.value;
  // gravação em sequência: a posição na lista (o Voltar volta para a lista)
  const seq = useDialogLayer<number>();
  const leaveSeq = () => {
    clearTimeout(timer.current);
    recorder.current?.(false);
    recorder.current = null;
    setBusy(null);
    seq.hide();
  };

  const confirmDialog = confirm && (
    <Dialog className="confirm-card" labelledBy="confirm-title" describedBy="confirm-desc">
      <h2 id="confirm-title">
        {confirm.profile ? `Apagar o nome gravado de “${confirm.word}”?` : `Apagar a voz de “${confirm.word}”?`}
      </h2>
      <p id="confirm-desc">
        {confirm.profile
          ? `O jogo volta a usar a voz do tablet para chamar ${confirm.word}.`
          : 'O jogo volta a usar a voz do tablet neste comando.'}
      </p>
      <div className="row">
        <button className="btn2" data-autofocus onClick={ask.hide}>
          Cancelar
        </button>
        <button
          className="btn-danger"
          onClick={() => {
            const it = confirm;
            ask.hide();
            void remove(it);
          }}
        >
          <Icon name="apagar" /> Apagar
        </button>
      </div>
    </Dialog>
  );

  if (seq.value !== null) {
    const i = seq.value;
    const it = items[i];
    const last = i === items.length - 1;
    const mine = busy?.key === it.key ? busy.state : null;
    const done = !!has[it.key];
    return (
      <main className="record-screen">
        <header className="hud">
          <button className="chip" onClick={leaveSeq}>
            <Icon name="voltar" /> Lista
          </button>
          <h2>
            <Icon name="microfone" /> Gravar em sequência
          </h2>
          <span className="hud-spacer" aria-hidden="true" />
        </header>
        <section className={`seq-card ${it.cls ?? ''}`} aria-labelledby="seq-word">
          <p className="seq-step">
            {i + 1} de {items.length}
            {it.profile && ' · nome'}
          </p>
          <p className="seq-word" id="seq-word">
            <ItemIcon it={it} /> {it.word}
          </p>
          <p className="seq-tip" aria-live="polite">
            {mine === 'recording'
              ? 'Gravando… fale agora!'
              : mine === 'processing'
                ? 'Guardando…'
                : done
                  ? <>
                    <Icon name="gravada" /> Gravada. Ouça, grave de novo ou siga.
                  </>
                  : it.profile
                    ? `Toque em Gravar e fale o nome: ${it.word}.`
                    : 'Toque em Gravar e fale bem alto e rápido.'}
          </p>
          <div className="seq-actions">
            {mine === 'recording' ? (
              <button className="rec-btn on seq-rec" onClick={stop}>
                <Icon name="parar" filled /> Parar
              </button>
            ) : (
              <button className="rec-btn seq-rec" disabled={!!busy} onClick={() => start(it)}>
                <Icon name="gravar" filled /> {done ? 'Gravar de novo' : 'Gravar'}
              </button>
            )}
            {done && (
              <button className="btn2" disabled={!!busy} onClick={() => play(it)}>
                <Icon name="jogar" /> Ouvir
              </button>
            )}
          </div>
          <div className="seq-foot">
            <button className="btn2" disabled={i === 0 || !!busy} onClick={() => seq.show(i - 1)}>
              <Icon name="voltar" /> Anterior
            </button>
            <button className="big" disabled={!!busy} onClick={() => (last ? seq.hide() : seq.show(i + 1))}>
              {last ? 'Concluir' : done ? 'Próxima' : 'Pular'} {!last && <Icon name="seguir" />}
            </button>
          </div>
        </section>
        {error && <p className="error">{error}</p>}
      </main>
    );
  }

  const row = (it: Item) => {
    const rec = busy?.key === it.key && busy.state === 'recording';
    return (
      <li key={it.key} className={`voice-row ${it.cls ?? 'voice-name'}`}>
        <span className="voice-word">
          <ItemIcon it={it} /> {it.word}
        </span>
        <button
          className={`rec-btn ${rec ? 'on' : ''}`}
          disabled={!!busy && busy.key !== it.key}
          onClick={() => (rec ? stop() : start(it))}
        >
          {rec ? (
            <>
              <Icon name="parar" filled /> Parar
            </>
          ) : busy?.key === it.key ? (
            '…'
          ) : (
            <>
              <Icon name="gravar" filled /> Gravar
            </>
          )}
        </button>
        <button className="chip" disabled={!has[it.key] || !!busy} onClick={() => play(it)}>
          <Icon name="jogar" /> Ouvir
        </button>
        <button
          className="chip"
          disabled={!has[it.key] || !!busy}
          onClick={() => ask.show(it)}
          aria-label={it.profile ? `Apagar o nome gravado de ${it.word}` : `Apagar a voz de ${it.word}`}
        >
          <Icon name="apagar" />
        </button>
        <span className="voice-status">
          {has[it.key] ? <Icon name="gravada" /> : <span aria-hidden="true">—</span>}
          <span className="sr-only">{has[it.key] ? 'gravada' : 'sem gravação'}</span>
        </span>
      </li>
    );
  };

  return (
    <main className="record-screen">
      <header className="hud">
        <button className="chip" onClick={onExit}>
          <Icon name="voltar" /> Voltar
        </button>
        <h2>
          <Icon name="microfone" /> Gravar vozes
        </h2>
        <span className="hud-spacer" aria-hidden="true" />
      </header>
      <div className="record-intro">
        <p className="hint">Grave sua voz para o jogo falar com a sua voz.</p>
        <button className="big" onClick={() => seq.show(0)}>
          <Icon name="jogar" /> Gravar em sequência
        </button>
        <p className="record-or">ou grave uma por uma, na lista abaixo</p>
      </div>
      {error && <p className="error">{error}</p>}

      <h3 className="voice-section">Comandos</h3>
      <ul className="voice-list">{COMMANDS.map(row)}</ul>

      <h3 className="voice-section">Nomes dos jogadores</h3>
      {names.length ? (
        <>
          <p className="hint voice-section-hint">No Passa!, o jogo chama cada um pelo nome.</p>
          <ul className="voice-list">{names.map(row)}</ul>
        </>
      ) : (
        <p className="hint voice-section-hint">Crie perfis na Área dos adultos para gravar o nome de cada um.</p>
      )}

      {confirmDialog}
    </main>
  );
}
