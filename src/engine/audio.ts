import { Action, ACTIONS, VoiceKey, voiceLang, voiceWord } from './actions';

/**
 * Áudio 100% sintetizado na Web Audio API. Tudo é agendado em tempo absoluto
 * do AudioContext — nunca via setTimeout — para manter o groove estável.
 */
export class AudioEngine {
  ctx: AudioContext;
  private master: GainNode;
  private noise: AudioBuffer;
  muted = false;

  constructor() {
    this.ctx = new AudioContext({ latencyHint: 'interactive' });
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.8;
    this.master.connect(this.ctx.destination);
    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  /** Deve ser chamado dentro do toque do usuário (política de autoplay). */
  async unlock() {
    if (this.ctx.state !== 'running') await this.ctx.resume();
  }

  get now() {
    return this.ctx.currentTime;
  }

  /** Atraso entre agendar um som e ele sair do alto-falante. */
  get outputLatency() {
    return (this.ctx.outputLatency || 0) + (this.ctx.baseLatency || 0);
  }

  setMuted(m: boolean) {
    this.muted = m;
    this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.now, 0.01);
  }

  // ---------- primitivas ----------
  private env(t: number, peak: number, attack: number, decay: number) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(this.master);
    return g;
  }

  private osc(t: number, type: OscillatorType, f0: number, f1: number, dur: number, out: AudioNode) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    o.connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  }

  private noiseBurst(t: number, dur: number, filterType: BiquadFilterType, freq: number, out: AudioNode) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.value = freq;
    s.connect(f).connect(out);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur);
    return f;
  }

  // ---------- bateria ----------
  kick(t: number, vol = 0.9) {
    this.osc(t, 'sine', 140, 45, 0.18, this.env(t, vol, 0.002, 0.25));
  }
  snare(t: number, vol = 0.35) {
    this.noiseBurst(t, 0.15, 'highpass', 1500, this.env(t, vol, 0.001, 0.14));
    this.osc(t, 'triangle', 220, 160, 0.08, this.env(t, vol * 0.6, 0.001, 0.08));
  }
  hat(t: number, vol = 0.12) {
    this.noiseBurst(t, 0.05, 'highpass', 7000, this.env(t, vol, 0.001, 0.04));
  }

  /** Padrão de 1 compasso 4/4: bumbo no 1 e 3, caixa no 2 e 4, chimbal nos contratempos. */
  beat(t: number, index: number, spb: number, countIn: boolean) {
    if (countIn) {
      this.osc(t, 'square', index % 4 === 0 ? 1320 : 880, 880, 0.05, this.env(t, 0.15, 0.001, 0.06));
      return;
    }
    const pos = index % 4;
    if (pos === 0 || pos === 2) this.kick(t);
    else this.snare(t);
    this.hat(t + spb / 2);
  }

  // ---------- efeitos de cada peça (modo Beat + confirmação) ----------
  actionSfx(action: Action, t: number, vol = 1) {
    switch (action) {
      case 'bop': // baque seco
        this.osc(t, 'sine', 220, 60, 0.12, this.env(t, 0.9 * vol, 0.001, 0.15));
        this.noiseBurst(t, 0.02, 'lowpass', 2000, this.env(t, 0.4 * vol, 0.001, 0.02));
        break;
      case 'twist': // catraca ascendente
        for (let i = 0; i < 6; i++) {
          const ti = t + i * 0.035;
          this.noiseBurst(ti, 0.015, 'bandpass', 1800 + i * 500, this.env(ti, 0.6 * vol, 0.001, 0.015));
        }
        break;
      case 'pull': // mola esticando + estalo
        {
          const g = this.env(t, 0.35 * vol, 0.005, 0.22);
          const o = this.osc(t, 'sine', 180, 900, 0.2, g);
          const lfo = this.ctx.createOscillator();
          const lg = this.ctx.createGain();
          lfo.frequency.value = 30;
          lg.gain.value = 60;
          lfo.connect(lg).connect(o.frequency);
          lfo.start(t);
          lfo.stop(t + 0.25);
          this.noiseBurst(t + 0.2, 0.02, 'highpass', 3000, this.env(t + 0.2, 0.5 * vol, 0.001, 0.02));
        }
        break;
      case 'selfie': // obturador: dois cliques secos
        [0, 0.07].forEach((d) =>
          this.noiseBurst(t + d, 0.02, 'bandpass', 3500, this.env(t + d, 0.7 * vol, 0.001, 0.025)),
        );
        break;
      case 'hammer': // batida metálica
        this.osc(t, 'square', 820, 780, 0.15, this.env(t, 0.25 * vol, 0.001, 0.18));
        this.osc(t, 'square', 1230, 1200, 0.12, this.env(t, 0.15 * vol, 0.001, 0.14));
        this.osc(t, 'sine', 160, 60, 0.08, this.env(t, 0.6 * vol, 0.001, 0.1));
        break;
      case 'sing': // nota com vibrato
        {
          const o = this.osc(t, 'triangle', 660, 660, 0.35, this.env(t, 0.35 * vol, 0.02, 0.35));
          const lfo = this.ctx.createOscillator();
          const lg = this.ctx.createGain();
          lfo.frequency.value = 6;
          lg.gain.value = 15;
          lfo.connect(lg).connect(o.frequency);
          lfo.start(t);
          lfo.stop(t + 0.4);
        }
        break;
      case 'golf': // whoosh + impacto na bola
        {
          const f = this.noiseBurst(t, 0.22, 'bandpass', 400, this.env(t, 0.5 * vol, 0.12, 0.1));
          f.frequency.setValueAtTime(400, t);
          f.frequency.exponentialRampToValueAtTime(3000, t + 0.2);
          this.osc(t + 0.2, 'sine', 1800, 900, 0.04, this.env(t + 0.2, 0.6 * vol, 0.001, 0.05));
        }
        break;
      case 'scrub': // esponja esfregando o vidro: rangidos agudos
        [0, 0.12].forEach((d) => {
          this.osc(t + d, 'sine', 1600, 2600, 0.09, this.env(t + d, 0.2 * vol, 0.005, 0.08));
          this.noiseBurst(t + d, 0.09, 'bandpass', 3000, this.env(t + d, 0.25 * vol, 0.01, 0.07));
        });
        break;
      case 'drink': // gole: bolhas graves subindo
        [0, 0.09, 0.18].forEach((d, i) =>
          this.osc(t + d, 'sine', 180 + i * 40, 420 + i * 60, 0.06, this.env(t + d, 0.5 * vol, 0.004, 0.07)),
        );
        break;
      case 'cradle': // caixinha de música
        [1047, 1319, 1568].forEach((f, i) =>
          this.osc(t + i * 0.13, 'triangle', f, f, 0.3, this.env(t + i * 0.13, 0.2 * vol, 0.003, 0.35)),
        );
        break;
      case 'answer': // toque de telefone (dois tons alternados)
        for (let i = 0; i < 6; i++) {
          const f = i % 2 ? 1700 : 1300;
          this.osc(t + i * 0.05, 'square', f, f, 0.045, this.env(t + i * 0.05, 0.1 * vol, 0.002, 0.045));
        }
        break;
      case 'saw': // serra na madeira: dois puxões de ruído áspero
        [0, 0.16].forEach((d) => {
          const f = this.noiseBurst(t + d, 0.14, 'bandpass', 900, this.env(t + d, 0.6 * vol, 0.03, 0.1));
          f.Q.value = 2;
          this.osc(t + d, 'sawtooth', 110, 140, 0.13, this.env(t + d, 0.12 * vol, 0.03, 0.1));
        });
        break;
      case 'flick': // "pling" de piparote
        this.osc(t, 'sine', 900, 2400, 0.06, this.env(t, 0.5 * vol, 0.001, 0.12));
        this.noiseBurst(t, 0.01, 'highpass', 5000, this.env(t, 0.4 * vol, 0.001, 0.01));
        break;
      case 'shout': // megafone: buzina quadrada com distorção curta
        this.osc(t, 'square', 330, 300, 0.25, this.env(t, 0.18 * vol, 0.01, 0.25));
        this.osc(t, 'sawtooth', 495, 450, 0.25, this.env(t, 0.1 * vol, 0.01, 0.25));
        break;
      case 'pop': // balão estourando: estalo seco + baque
        this.noiseBurst(t, 0.06, 'lowpass', 2500, this.env(t, 1 * vol, 0.001, 0.06));
        this.osc(t, 'sine', 180, 50, 0.1, this.env(t, 0.6 * vol, 0.001, 0.1));
        break;
    }
  }

  fail(t: number) {
    this.osc(t, 'sawtooth', 400, 70, 0.7, this.env(t, 0.35, 0.005, 0.7));
    this.osc(t, 'square', 300, 50, 0.7, this.env(t, 0.15, 0.005, 0.7));
  }

  /** Apito do "Passa!": dois trinados curtos. */
  pass(t: number) {
    for (const d of [0, 0.16]) this.osc(t + d, 'sine', 2400, 2900, 0.12, this.env(t + d, 0.22, 0.005, 0.1));
  }

  speedup(t: number) {
    [523, 659, 784].forEach((f, i) =>
      this.osc(t + i * 0.06, 'triangle', f, f, 0.08, this.env(t + i * 0.06, 0.25, 0.002, 0.1)),
    );
  }

  fanfare(t: number) {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) =>
      this.osc(t + i * 0.12, 'square', f, f, 0.1, this.env(t + i * 0.12, 0.15, 0.005, 0.14)),
    );
  }

  // ---------- voz ----------
  /** Buffers gravados (futuro: voz do jogador, via IndexedDB). */
  voices: Partial<Record<VoiceKey, AudioBuffer>> = {};

  /** Toca o comando falado. Usa gravação se existir; senão, voz do Android (com atraso). */
  /** Lê uma frase com a voz do Android, na velocidade de conversa (instruções do Aprender). */
  say(text: string) {
    if (this.muted || !('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'pt-BR';
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }

  voice(action: VoiceKey, t: number) {
    const buf = this.voices[action];
    if (buf) {
      const s = this.ctx.createBufferSource();
      s.buffer = buf;
      s.connect(this.master);
      s.start(t);
      return;
    }
    if (this.muted || !('speechSynthesis' in window)) return;
    const delay = Math.max(0, (t - this.now) * 1000 - 120); // compensa parte da latência do TTS
    setTimeout(() => {
      const u = new SpeechSynthesisUtterance(voiceWord(action).replace('!', ''));
      u.lang = voiceLang(action) ?? 'pt-BR';
      u.rate = 1.4;
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    }, delay);
  }
}
