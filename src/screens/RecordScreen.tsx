import { useEffect, useRef, useState } from 'react';
import { ACTIONS, VOICE_KEYS, VoiceKey, voiceWord } from '../engine/actions';
import { runner } from '../engine/runner';
import { deleteVoice, getVoice, processRecording, saveVoice, toBuffer } from '../engine/voices';
import { Layer, openLayer } from '../back';
import { Dialog } from '../components/Dialog';
import { Emoji } from '../components/a11y';

const MAX_MS = 2000;

type State = 'idle' | 'recording' | 'processing';

export function RecordScreen({ onExit }: { onExit: () => void }) {
  const [has, setHas] = useState<Partial<Record<VoiceKey, boolean>>>({});
  const [busy, setBusy] = useState<{ action: VoiceKey; state: State } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const stream = useRef<MediaStream | null>(null);
  /** Função que encerra a gravação em andamento. */
  const recorder = useRef<(() => void) | null>(null);
  const timer = useRef<number>();

  useEffect(() => {
    Promise.all(VOICE_KEYS.map(async (a) => [a, !!(await getVoice(a))] as const))
      .then((pairs) => setHas(Object.fromEntries(pairs)))
      .catch(() => setError('Não foi possível acessar o armazenamento do aparelho.'));
    return () => {
      clearTimeout(timer.current);
      stream.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  async function start(action: VoiceKey) {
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
    proc.onaudioprocess = (e) => chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
    source.connect(proc).connect(silent).connect(ctx.destination);

    recorder.current = async () => {
      source.disconnect();
      proc.disconnect();
      silent.disconnect();
      setBusy({ action, state: 'processing' });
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
          await saveVoice(action, r);
          audio.voices[action] = toBuffer(ctx, r);
          setHas((h) => ({ ...h, [action]: true }));
          play(action);
        }
      } catch (e) {
        setError(`Erro ao salvar a gravação: ${e instanceof Error ? e.message : String(e)}`);
      }
      setBusy(null);
    };
    navigator.vibrate?.(30);
    setBusy({ action, state: 'recording' });
    timer.current = window.setTimeout(stop, MAX_MS);
  }

  function stop() {
    clearTimeout(timer.current);
    const finish = recorder.current;
    recorder.current = null;
    finish?.();
  }

  async function play(action: VoiceKey) {
    const audio = await runner.ensureAudio();
    if (audio.voices[action]) audio.voice(action, audio.now + 0.02);
  }

  async function remove(action: VoiceKey) {
    await deleteVoice(action);
    delete runner.audio?.voices[action];
    setHas((h) => ({ ...h, [action]: false }));
  }

  // apagar pede confirmação (o Voltar do Android cancela)
  const [confirm, setConfirm] = useState<VoiceKey | null>(null);
  const confirmLayer = useRef<Layer | null>(null);
  const askRemove = (action: VoiceKey) => {
    confirmLayer.current = openLayer(() => {
      confirmLayer.current = null;
      setConfirm(null);
      return 'close';
    });
    setConfirm(action);
  };
  const closeConfirm = () => {
    confirmLayer.current?.close();
    confirmLayer.current = null;
    setConfirm(null);
  };

  return (
    <main className="record-screen">
      <header className="hud">
        <button className="chip" onClick={onExit}>
          <Emoji>←</Emoji> Voltar
        </button>
        <h2>
          <Emoji>🎤</Emoji> Gravar comandos
        </h2>
      </header>
      <p className="hint">Toque em gravar e fale o comando bem alto e rápido!</p>

      <ul className="voice-list">
        {VOICE_KEYS.map((a) => {
          const rec = busy?.action === a && busy.state === 'recording';
          return (
            <li key={a} className={`voice-row cmd-${a}`}>
              <span className="voice-word">
                <Emoji>{a === 'pass' ? '👥' : ACTIONS[a].icon}</Emoji> {voiceWord(a)}
              </span>
              <button
                className={`rec-btn ${rec ? 'on' : ''}`}
                disabled={!!busy && busy.action !== a}
                onClick={() => (rec ? stop() : start(a))}
              >
                {rec ? (
                  <>
                    <Emoji>⏹</Emoji> Parar
                  </>
                ) : busy?.action === a ? (
                  '…'
                ) : (
                  <>
                    <Emoji>⏺</Emoji> Gravar
                  </>
                )}
              </button>
              <button className="chip" disabled={!has[a] || !!busy} onClick={() => play(a)}>
                <Emoji>▶</Emoji> Ouvir
              </button>
              <button className="chip" disabled={!has[a] || !!busy} onClick={() => askRemove(a)}
                aria-label={`Apagar a voz de ${voiceWord(a)}`}>
                🗑
              </button>
              <span className="voice-status">
                <Emoji>{has[a] ? '✅' : '—'}</Emoji>
                <span className="sr-only">{has[a] ? 'gravada' : 'sem gravação'}</span>
              </span>
            </li>
          );
        })}
      </ul>
      {error && <p className="error">{error}</p>}

      {confirm && (
        <Dialog className="confirm-card" labelledBy="confirm-title" describedBy="confirm-desc">
          <h2 id="confirm-title">Apagar a voz de “{voiceWord(confirm)}”?</h2>
          <p id="confirm-desc">O jogo volta a usar a voz do tablet neste comando.</p>
          <div className="row">
            <button className="btn2" data-autofocus onClick={closeConfirm}>
              Cancelar
            </button>
            <button
              className="btn-danger"
              onClick={() => {
                const a = confirm;
                closeConfirm();
                void remove(a);
              }}
            >
              <Emoji>🗑</Emoji> Apagar
            </button>
          </div>
        </Dialog>
      )}
    </main>
  );
}
