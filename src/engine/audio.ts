import { Action, ACTIONS, VoiceKey, voiceLang, voiceWord } from './actions';
import type { Level, Settings, VoiceRate } from './storage';

/** Ganho de cada nível de volume (3 = o volume de sempre). */
export const LEVEL_GAIN: Record<Level, number> = { 0: 0, 1: 0.35, 2: 0.65, 3: 1 };
/** Velocidade da voz sintética. Rápida é a de sempre, que cabe no ritmo. */
export const VOICE_RATE: Record<VoiceRate, number> = { devagar: 0.9, normal: 1.15, rapida: 1.4 };
/** Volume geral: o de sempre e o do som suave. */
const MASTER = 0.8;
const MASTER_SOFT = 0.5;

/** O que o motor de áudio usa das configurações. */
export type SoundMix = Pick<Settings, 'music' | 'voice' | 'sfx' | 'soft' | 'voiceRate'>;

const level = (v: unknown, min = 0): Level =>
  (typeof v === 'number' && Number.isInteger(v) ? Math.min(3, Math.max(min, v)) : 3) as Level;

/**
 * Mistura das configurações, sem lixo: nível inválido vira o de sempre; a voz nunca fica muda.
 * O tema Calmo traz o som suave junto, sem mudar o que está gravado (fora dele, volta o de antes).
 */
export function soundMix(s: Partial<Settings>): SoundMix {
  return {
    music: level(s.music),
    voice: level(s.voice, 1),
    sfx: level(s.sfx),
    soft: s.soft === true || s.theme === 'calmo',
    voiceRate: s.voiceRate && s.voiceRate in VOICE_RATE ? s.voiceRate : 'rapida',
  };
}

/**
 * Áudio 100% sintetizado na Web Audio API. Tudo é agendado em tempo absoluto
 * do AudioContext — nunca via setTimeout — para manter o groove estável.
 * Três barramentos (música, voz, efeitos) somam no volume geral.
 */
export class AudioEngine {
  ctx: AudioContext;
  private master: GainNode;
  private music: GainNode;
  private voiceBus: GainNode;
  private sfx: GainNode;
  /** Som suave: segura os picos (só entra no caminho nesse modo). */
  private comp: DynamicsCompressorNode;
  private noise: AudioBuffer;
  muted = false;
  private mix: SoundMix = soundMix({});

  constructor() {
    this.ctx = new AudioContext({ latencyHint: 'interactive' });
    this.master = this.ctx.createGain();
    this.master.gain.value = MASTER;
    this.master.connect(this.ctx.destination);
    this.comp = this.ctx.createDynamicsCompressor();
    this.comp.threshold.value = -24;
    this.comp.knee.value = 12;
    this.comp.ratio.value = 6;
    this.comp.connect(this.ctx.destination);
    const bus = () => {
      const g = this.ctx.createGain();
      g.connect(this.master);
      return g;
    };
    this.music = bus();
    this.voiceBus = bus();
    this.sfx = bus();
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
    this.master.gain.setTargetAtTime(m ? 0 : this.masterLevel, this.now, 0.01);
  }

  private get masterLevel() {
    return this.mix.soft ? MASTER_SOFT : MASTER;
  }

  /** Volumes, som suave e velocidade da voz (vale já para o próximo som). */
  setMix(m: SoundMix) {
    const softChanged = m.soft !== this.mix.soft;
    this.mix = m;
    const t = this.now;
    this.music.gain.setTargetAtTime(LEVEL_GAIN[m.music], t, 0.01);
    this.voiceBus.gain.setTargetAtTime(LEVEL_GAIN[m.voice], t, 0.01);
    this.sfx.gain.setTargetAtTime(LEVEL_GAIN[m.sfx], t, 0.01);
    if (!this.muted) this.master.gain.setTargetAtTime(this.masterLevel, t, 0.01);
    if (softChanged) {
      // fora do som suave, o caminho é direto (o compressor atrasaria uns milissegundos)
      this.master.disconnect();
      this.master.connect(m.soft ? this.comp : this.ctx.destination);
    }
  }

  // ---------- primitivas ----------
  /** Envelope de um som; `out` é o barramento (efeitos, se nada for dito). */
  private env(t: number, peak: number, attack: number, decay: number, out: AudioNode = this.sfx) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(out);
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
    this.osc(t, 'sine', 140, 45, 0.18, this.env(t, vol, 0.002, 0.25, this.music));
  }
  snare(t: number, vol = 0.35) {
    this.noiseBurst(t, 0.15, 'highpass', 1500, this.env(t, vol, 0.001, 0.14, this.music));
    this.osc(t, 'triangle', 220, 160, 0.08, this.env(t, vol * 0.6, 0.001, 0.08, this.music));
  }
  hat(t: number, vol = 0.12) {
    this.noiseBurst(t, 0.05, 'highpass', 7000, this.env(t, vol, 0.001, 0.04, this.music));
  }

  /** Padrão de 1 compasso 4/4: bumbo no 1 e 3, caixa no 2 e 4, chimbal nos contratempos. */
  beat(t: number, index: number, spb: number, countIn: boolean) {
    if (countIn) {
      // bipes da contagem (no som suave, onda mais redonda)
      const wave = this.mix.soft ? 'triangle' : 'square';
      this.osc(t, wave, index % 4 === 0 ? 1320 : 880, 880, 0.05, this.env(t, 0.15, 0.001, 0.06, this.music));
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

  /**
   * Erro. O de sempre desce como uma buzina, mas mais curto e sem a onda dente de serra
   * (era áspero para quem é sensível a sons). No som suave, só um "bloop" grave e baixo.
   */
  fail(t: number) {
    if (this.mix.soft) {
      this.osc(t, 'sine', 330, 160, 0.25, this.env(t, 0.2, 0.01, 0.28));
      return;
    }
    this.osc(t, 'triangle', 392, 98, 0.45, this.env(t, 0.32, 0.005, 0.45));
    this.osc(t, 'square', 294, 74, 0.45, this.env(t, 0.08, 0.005, 0.45));
  }

  /**
   * Apito do "Passa!": dois trinados curtos, com uma camada grave por baixo (os agudos de
   * 2,4–2,9 kHz são os primeiros que se perdem com a idade).
   */
  pass(t: number) {
    for (const d of [0, 0.16]) {
      this.osc(t + d, 'sine', 2400, 2900, 0.12, this.env(t + d, 0.22, 0.005, 0.1));
      this.osc(t + d, 'triangle', 600, 725, 0.12, this.env(t + d, 0.3, 0.005, 0.1));
    }
  }

  speedup(t: number) {
    const vol = this.mix.soft ? 0.15 : 0.25;
    [523, 659, 784].forEach((f, i) =>
      this.osc(t + i * 0.06, 'triangle', f, f, 0.08, this.env(t + i * 0.06, vol, 0.002, 0.1)),
    );
  }

  /** Comemoração (recorde, desafio vencido). No som suave, 3 notas redondas em vez de 6. */
  fanfare(t: number) {
    if (this.mix.soft) {
      [523, 659, 784].forEach((f, i) =>
        this.osc(t + i * 0.12, 'triangle', f, f, 0.1, this.env(t + i * 0.12, 0.18, 0.005, 0.16)),
      );
      return;
    }
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) =>
      this.osc(t + i * 0.12, 'square', f, f, 0.1, this.env(t + i * 0.12, 0.15, 0.005, 0.14)),
    );
  }

  /**
   * Metrônomo da calibração do ritmo: um clique curto e seco em cada tempo (os `accents`
   * primeiros, mais agudos, são os de escutar). Vai direto ao volume geral, então os
   * volumes de música e efeitos não o calam (o mudo, sim). Devolve como parar.
   */
  clicks(times: number[], accents: number): () => void {
    const out = this.ctx.createGain();
    out.connect(this.master);
    times.forEach((t, i) => {
      const f = i < accents ? 1320 : 880;
      this.osc(t, 'triangle', f, f, 0.05, this.env(t, 0.6, 0.001, 0.06, out));
    });
    return () => out.disconnect();
  }

  /** Amostra para ajustar os volumes: um compasso de bateria, a voz do Bate! e o efeito dele. */
  preview() {
    const spb = 60 / 85;
    const t = this.now + 0.1;
    for (let i = 0; i < 4; i++) this.beat(t + i * spb, i, spb, false);
    this.voice('bop', t);
    this.actionSfx('bop', t + 2 * spb, 0.8);
  }

  // ---------- voz ----------
  /** Comandos gravados pelo jogador (IndexedDB). */
  voices: Partial<Record<VoiceKey, AudioBuffer>> = {};
  /** Nomes gravados dos jogadores (id do perfil → gravação), para a vez no Passa!. */
  names: Record<string, AudioBuffer> = {};

  /** Volume da voz sintética, que não passa pela Web Audio (segue o nível da voz e o som suave). */
  private get ttsVolume() {
    return LEVEL_GAIN[this.mix.voice] * (this.mix.soft ? MASTER_SOFT / MASTER : 1);
  }

  /**
   * Lê uma frase com a voz do Android, na velocidade de conversa (instruções do Aprender);
   * com a voz em "devagar", mais devagar.
   */
  say(text: string) {
    if (this.muted || !('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'pt-BR';
    u.rate = Math.min(1, VOICE_RATE[this.mix.voiceRate]);
    u.volume = this.ttsVolume;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }

  /**
   * Chama o jogador pelo nome no tempo `t`: a gravação do nome, se houver; senão, a voz do
   * Android lê `fala` (ex.: "Vez de Ana") sem cortar o que ela ainda estiver dizendo (o
   * "Passa" sintético). Nomes saem no máximo na velocidade normal, para entender bem.
   */
  callName(id: string, fala: string, t: number) {
    const buf = this.names[id];
    if (buf) {
      const s = this.ctx.createBufferSource();
      s.buffer = buf;
      s.connect(this.voiceBus);
      s.start(t);
      return;
    }
    if (this.muted || !('speechSynthesis' in window)) return;
    const delay = Math.max(0, (t - this.now) * 1000 - 120);
    setTimeout(() => {
      const u = new SpeechSynthesisUtterance(fala);
      u.lang = 'pt-BR';
      u.rate = Math.min(VOICE_RATE.normal, VOICE_RATE[this.mix.voiceRate]);
      u.volume = this.ttsVolume;
      speechSynthesis.speak(u);
    }, delay);
  }

  /** Toca o comando falado. Usa gravação se existir; senão, voz do Android (com atraso). */
  voice(action: VoiceKey, t: number) {
    const buf = this.voices[action];
    if (buf) {
      const s = this.ctx.createBufferSource();
      s.buffer = buf;
      s.connect(this.voiceBus);
      s.start(t);
      return;
    }
    if (this.muted || !('speechSynthesis' in window)) return;
    const delay = Math.max(0, (t - this.now) * 1000 - 120); // compensa parte da latência do TTS
    setTimeout(() => {
      const u = new SpeechSynthesisUtterance(voiceWord(action).replace('!', ''));
      u.lang = voiceLang(action) ?? 'pt-BR';
      u.rate = VOICE_RATE[this.mix.voiceRate];
      u.volume = this.ttsVolume;
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    }, delay);
  }
}
