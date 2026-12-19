/**
 * Grita!: mede o volume do microfone. O microfone só fica aberto enquanto o
 * comando Grita! está ativo (abrir o microfone no Android pode baixar o volume
 * do jogo); a permissão é pedida uma vez no início do modo Ação.
 */

/** Limiar de volume (RMS) e tempo mínimo acima dele — ajustáveis após teste real. */
export const SHOUT_RMS = 0.1;
export const SHOUT_HOLD_MS = 150;

export class ShoutDetector {
  private since: number | null = null;
  constructor(
    private threshold = SHOUT_RMS,
    private holdMs = SHOUT_HOLD_MS,
  ) {}
  feed(t: number, rms: number) {
    if (rms >= this.threshold) this.since ??= t;
    else this.since = null;
    return {
      progress: Math.min(1, rms / this.threshold),
      done: this.since !== null && t - this.since >= this.holdMs,
    };
  }
}

const MIC_ASKED = 'bopit.micAsked';

const queryMic = () =>
  // sem a API (ou sem o nome "microphone"), cai no catch de quem chama
  Promise.resolve().then(() => navigator.permissions.query({ name: 'microphone' as PermissionName }));

/** Sem microfone possível (sem HTTPS, como na rede local), não há o que explicar. */
const micPossible = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

/** Sem a API de permissões: a explicação aparece uma vez só. */
function notAskedYet() {
  try {
    return !localStorage.getItem(MIC_ASKED);
  } catch {
    return false;
  }
}

/**
 * Pré-permissão (proposta, 7.12): o Android ainda vai perguntar sobre o microfone? Então
 * o jogo explica antes para que serve.
 */
export async function micNeedsIntro(): Promise<boolean> {
  if (!micPossible()) return false;
  try {
    return (await queryMic()).state === 'prompt';
  } catch {
    return notAskedYet();
  }
}

/**
 * Acompanha `micNeedsIntro`: avisa agora e a cada resposta ao pedido do Android (na
 * partida ou no Aprender). Devolve como parar.
 */
export function watchMicIntro(cb: (need: boolean) => void): () => void {
  if (!micPossible()) {
    cb(false);
    return () => {};
  }
  let status: PermissionStatus | null = null;
  let stopped = false;
  const onChange = () => cb(status!.state === 'prompt');
  queryMic()
    .then((s) => {
      if (stopped) return;
      status = s;
      s.addEventListener('change', onChange);
      onChange();
    })
    .catch(() => {
      if (!stopped) cb(notAskedYet());
    });
  return () => {
    stopped = true;
    status?.removeEventListener('change', onChange);
  };
}

/** A explicação já foi vista e a pessoa seguiu: o pedido do Android vem agora. */
export function markMicAsked() {
  try {
    localStorage.setItem(MIC_ASKED, '1');
  } catch {
    /* armazenamento indisponível */
  }
}

const AUDIO: MediaStreamConstraints = {
  // cancelamento de eco evita que a própria música do jogo conte como grito
  audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false },
};

export class MicMeter {
  /** Permissão concedida (senão, o cartão vira botão de toque). */
  available = false;
  private stream: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private timer: number | undefined;
  private armId = 0;

  /** Pede a permissão uma vez e fecha o microfone em seguida. */
  async requestPermission() {
    if (this.available) return;
    try {
      const s = await navigator.mediaDevices.getUserMedia(AUDIO);
      s.getTracks().forEach((t) => t.stop());
      this.available = true;
    } catch {
      this.available = false;
    }
  }

  async arm(ctx: AudioContext, onProgress: (p: number) => void, onDone: () => void) {
    this.disarm();
    if (!this.available) return;
    const id = ++this.armId;
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia(AUDIO);
    } catch {
      return;
    }
    if (id !== this.armId) {
      // desarmado enquanto o microfone abria
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    this.stream = stream;
    this.source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    this.source.connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    const det = new ShoutDetector();
    this.timer = window.setInterval(() => {
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (const v of buf) sum += v * v;
      const st = det.feed(performance.now(), Math.sqrt(sum / buf.length));
      onProgress(st.progress);
      if (st.done) {
        this.disarm();
        onDone();
      }
    }, 30);
  }

  disarm() {
    this.armId++;
    clearInterval(this.timer);
    this.timer = undefined;
    this.source?.disconnect();
    this.source = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }
}
