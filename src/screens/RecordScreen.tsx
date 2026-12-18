import { useEffect, useRef, useState } from 'react';
import { ACTIONS, VOICE_KEYS, VoiceKey, voiceWord } from '../engine/actions';
import { runner } from '../engine/runner';
import { deleteVoice, getVoice, processRecording, saveVoice, toBuffer } from '../engine/voices';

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

  return (
    <main className="record-screen">
      <header className="hud">
        <button className="chip" onClick={onExit}>
          ← Voltar
        </button>
        <h2>🎤 Gravar comandos</h2>
      </header>
      <p className="hint">Toque em gravar e fale o comando bem alto e rápido!</p>

      <ul className="voice-list">
        {VOICE_KEYS.map((a) => {
          const rec = busy?.action === a && busy.state === 'recording';
          return (
            <li key={a} className={`voice-row cmd-${a}`}>
              <span className="voice-word">
                {a === 'pass' ? '👥' : ACTIONS[a].icon} {voiceWord(a)}
              </span>
              <button
                className={`rec-btn ${rec ? 'on' : ''}`}
                disabled={!!busy && busy.action !== a}
                onClick={() => (rec ? stop() : start(a))}
              >
                {rec ? '⏹ Parar' : busy?.action === a ? '…' : '⏺ Gravar'}
              </button>
              <button className="chip" disabled={!has[a] || !!busy} onClick={() => play(a)}>
                ▶ Ouvir
              </button>
              <button className="chip" disabled={!has[a] || !!busy} onClick={() => remove(a)} aria-label="Apagar">
                🗑
              </button>
              <span className="voice-status">{has[a] ? '✅' : '—'}</span>
            </li>
          );
        })}
      </ul>
      {error && <p className="error">{error}</p>}
    </main>
  );
}
