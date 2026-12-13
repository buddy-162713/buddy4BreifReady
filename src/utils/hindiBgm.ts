/**
 * Procedural Hindi Raag Yaman Cinematic BGM Engine (Web Audio API).
 * Zero external audio assets — synthesizes an expressive Tanpura drone (Sa–Pa–Sa'),
 * Bansuri flute phrases with gentle meend pitch glides, Santoor/Sitar harmonic plucks,
 * and warm concert-hall convolution reverb. Handles browser autoplay policies cleanly.
 */

export interface HindiBgmStatus {
  isPlaying: boolean;
  isMuted: boolean;
  awaitingGesture: boolean;
}

// Raag Yaman frequencies anchored on C3 (Sa = 130.81 Hz):
// Sa (130.81), Re (146.83), Ga (164.81), Ma# (185.00), Pa (196.00), Dha (220.00), Ni (246.94), Sa' (261.63)
const YAMAN_SCALE_HZ = [
  130.81, // Sa
  146.83, // Re
  164.81, // Ga
  185.0,  // Tivra Ma
  196.0,  // Pa
  220.0,  // Dha
  246.94, // Ni
  261.63, // Sa'
  293.66, // Re'
  329.63, // Ga'
  369.99, // Ma#'
  392.0,  // Pa'
];

// Classic serene Raag Yaman melodic phrases (scale indices + duration in beats)
const BANSURI_PHRASES: Array<Array<{ idx: number; beats: number }>> = [
  [
    { idx: 6, beats: 1.5 }, // Ni
    { idx: 1, beats: 1.5 }, // Re
    { idx: 2, beats: 2.0 }, // Ga
    { idx: 3, beats: 1.5 }, // Ma#
    { idx: 4, beats: 2.5 }, // Pa
  ],
  [
    { idx: 4, beats: 1.2 }, // Pa
    { idx: 3, beats: 1.0 }, // Ma#
    { idx: 2, beats: 1.5 }, // Ga
    { idx: 1, beats: 1.5 }, // Re
    { idx: 0, beats: 3.0 }, // Sa
  ],
  [
    { idx: 6, beats: 1.0 }, // Ni
    { idx: 8, beats: 1.5 }, // Re'
    { idx: 9, beats: 2.0 }, // Ga'
    { idx: 8, beats: 1.2 }, // Re'
    { idx: 7, beats: 2.5 }, // Sa'
  ],
  [
    { idx: 5, beats: 1.2 }, // Dha
    { idx: 4, beats: 1.4 }, // Pa
    { idx: 3, beats: 1.2 }, // Ma#
    { idx: 2, beats: 1.6 }, // Ga
    { idx: 1, beats: 1.2 }, // Re
    { idx: 0, beats: 2.4 }, // Sa
  ],
];

const SANTOOR_MOTIF = [0, 2, 4, 6, 7, 9, 7, 4, 3, 2, 1, 0];

const MUTE_STORAGE_KEY = 'b4br_bgm_muted_v1';

function createWarmReverbBuffer(ctx: AudioContext, durationSec = 2.1): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const buffer = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const decay = Math.pow(1 - i / length, 2.35);
      const white = Math.random() * 2 - 1;
      // Simple one-pole low-pass for lush acoustic warmth
      lp = lp * 0.72 + white * 0.28;
      data[i] = lp * decay * 0.48;
    }
  }
  return buffer;
}

class HindiRagaBgmEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private wetBus: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private droneNodes: Array<{ stop: () => void }> = [];
  private schedulerTimer: number | null = null;
  private gestureHooked = false;
  private listeners = new Set<(status: HindiBgmStatus) => void>();

  private active = false;
  private isPlayingState = false;
  private awaitingGestureState = false;
  private mutedState = this.loadMutedPreference();

  private phraseStep = 0;
  private noteInPhrase = 0;
  private santoorStep = 0;
  private beatCounter = 0;
  private prevFluteHz = YAMAN_SCALE_HZ[6];

  private loadMutedPreference(): boolean {
    try {
      return localStorage.getItem(MUTE_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  private saveMutedPreference(muted: boolean) {
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, muted ? '1' : '0');
    } catch {
      // ignore storage failure
    }
  }

  public getStatus(): HindiBgmStatus {
    return {
      isPlaying: this.isPlayingState && !this.mutedState,
      isMuted: this.mutedState,
      awaitingGesture: this.awaitingGestureState,
    };
  }

  public subscribe(listener: (status: HindiBgmStatus) => void): () => void {
    this.listeners.add(listener);
    listener(this.getStatus());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    const snapshot = this.getStatus();
    for (const cb of this.listeners) {
      cb(snapshot);
    }
  }

  private ensureGraph(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = this.mutedState ? 0 : 0.24;
      master.connect(ctx.destination);

      const dry = ctx.createGain();
      dry.gain.value = 0.72;
      dry.connect(master);

      const wet = ctx.createGain();
      wet.gain.value = 0.45;
      const convolver = ctx.createConvolver();
      convolver.buffer = createWarmReverbBuffer(ctx, 2.2);
      wet.connect(convolver);
      convolver.connect(master);

      this.ctx = ctx;
      this.masterGain = master;
      this.dryBus = dry;
      this.wetBus = wet;
    }

    return this.ctx;
  }

  private startTanpuraDrone(ctx: AudioContext) {
    if (!this.dryBus || !this.wetBus || this.droneNodes.length > 0) return;

    // Classic Tanpura tuning: Pa (G2 = 98 Hz), Sa (C3 = 130.81 Hz), Sa (C3 detuned), Sa_low (C2 = 65.41 Hz)
    const freqs = [98.0, 130.81, 131.15, 65.41];
    freqs.forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 3 ? 'sine' : 'triangle';
      osc.frequency.value = hz;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = idx === 3 ? 210 : 420 + idx * 60;
      filter.Q.value = 2.2;

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.14 + idx * 0.05;
      lfoGain.gain.value = 0.018;
      lfo.connect(lfoGain);

      const droneGain = ctx.createGain();
      droneGain.gain.value = idx === 3 ? 0.12 : 0.06;
      lfoGain.connect(droneGain.gain);

      osc.connect(filter);
      filter.connect(droneGain);
      droneGain.connect(this.dryBus!);
      droneGain.connect(this.wetBus!);

      osc.start();
      lfo.start();
      this.droneNodes.push({
        stop: () => {
          try {
            osc.stop();
            lfo.stop();
            osc.disconnect();
            lfo.disconnect();
          } catch {
            // already stopped
          }
        },
      });
    });
  }

  private playBansuriNote(ctx: AudioContext, targetHz: number, durationSec: number) {
    if (!this.dryBus || !this.wetBus) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    // Expressive Raag Yaman Meend glide from previous flute note
    osc.frequency.setValueAtTime(this.prevFluteHz, now);
    osc.frequency.exponentialRampToValueAtTime(targetHz * 2, now + Math.min(0.18, durationSec * 0.28));
    this.prevFluteHz = targetHz * 2;

    // Gentle vibrato
    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();
    vib.frequency.value = 4.8;
    vibGain.gain.value = 2.6;
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1450;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.14, now + 0.14);
    env.gain.setValueAtTime(0.11, now + Math.max(0.2, durationSec - 0.25));
    env.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.dryBus);
    env.connect(this.wetBus);

    osc.start(now);
    vib.start(now);
    osc.stop(now + durationSec + 0.04);
    vib.stop(now + durationSec + 0.04);
  }

  private playSantoorPluck(ctx: AudioContext, hz: number) {
    if (!this.dryBus || !this.wetBus) return;
    const now = ctx.currentTime;

    const carrier = ctx.createOscillator();
    carrier.type = 'sine';
    carrier.frequency.value = hz * 2;

    const harmonic = ctx.createOscillator();
    harmonic.type = 'triangle';
    harmonic.frequency.value = hz * 4;

    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(0.06, now);
    harmGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.095, now + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);

    carrier.connect(env);
    harmonic.connect(harmGain);
    harmGain.connect(env);
    env.connect(this.dryBus);
    env.connect(this.wetBus);

    carrier.start(now);
    harmonic.start(now);
    carrier.stop(now + 1.2);
    harmonic.stop(now + 0.45);
  }

  private playSoftBayanPulse(ctx: AudioContext, accent: boolean) {
    if (!this.dryBus || !this.wetBus) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(accent ? 104 : 84, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.19);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(accent ? 0.14 : 0.075, now + 0.014);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    osc.connect(env);
    env.connect(this.dryBus);
    env.connect(this.wetBus);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  private scheduleMusicLoop(ctx: AudioContext) {
    if (this.schedulerTimer !== null) return;

    const stepMs = 460; // ~130 BPM gentle cinematic pulse
    const tick = () => {
      if (!this.active || !this.ctx || this.ctx.state !== 'running') return;
      if (!this.mutedState) {
        // 1. Shimmering Santoor arpeggio every beat
        const santoorNoteIdx = SANTOOR_MOTIF[this.santoorStep % SANTOOR_MOTIF.length];
        this.playSantoorPluck(ctx, YAMAN_SCALE_HZ[santoorNoteIdx]);
        this.santoorStep++;

        // 2. Gentle warm tabla/bayan low thump every 2nd beat
        if (this.beatCounter % 2 === 0) {
          this.playSoftBayanPulse(ctx, this.beatCounter % 8 === 0);
        }

        // 3. Bansuri flute melody cadence every 3 beats
        if (this.beatCounter % 3 === 0) {
          const phrase = BANSURI_PHRASES[this.phraseStep % BANSURI_PHRASES.length];
          const note = phrase[this.noteInPhrase % phrase.length];
          this.playBansuriNote(ctx, YAMAN_SCALE_HZ[note.idx], note.beats * (stepMs / 1000) * 1.45);
          this.noteInPhrase++;
          if (this.noteInPhrase >= phrase.length) {
            this.noteInPhrase = 0;
            this.phraseStep++;
          }
        }
      }
      this.beatCounter++;
    };

    tick();
    this.schedulerTimer = window.setInterval(tick, stepMs);
  }

  private attachGestureUnlocker() {
    if (this.gestureHooked || typeof window === 'undefined') return;
    this.gestureHooked = true;

    const unlock = async () => {
      if (!this.active || !this.ctx) return;
      try {
        await this.ctx.resume();
        if (this.ctx.state === 'running') {
          this.awaitingGestureState = false;
          this.isPlayingState = true;
          this.startTanpuraDrone(this.ctx);
          this.scheduleMusicLoop(this.ctx);
          this.emit();
          cleanup();
        }
      } catch {
        // still blocked; keep awaiting
      }
    };

    const cleanup = () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchstart', unlock);
      this.gestureHooked = false;
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
  }

  public async start(): Promise<void> {
    this.active = true;
    const ctx = this.ensureGraph();
    if (!ctx) return;

    const userActivation = (
      navigator as unknown as { userActivation?: { hasBeenActive?: boolean } }
    ).userActivation;
    const canTryResume = userActivation ? Boolean(userActivation.hasBeenActive) : false;

    if (ctx.state === 'running') {
      this.awaitingGestureState = false;
      this.isPlayingState = true;
      this.startTanpuraDrone(ctx);
      this.scheduleMusicLoop(ctx);
      this.emit();
      return;
    }

    if (canTryResume) {
      try {
        await ctx.resume();
      } catch {
        // Browser autoplay restriction until user gesture
      }
    }

    if ((ctx.state as AudioContextState) === 'running') {
      this.awaitingGestureState = false;
      this.isPlayingState = true;
      this.startTanpuraDrone(ctx);
      this.scheduleMusicLoop(ctx);
      this.emit();
    } else {
      this.awaitingGestureState = true;
      this.isPlayingState = false;
      this.attachGestureUnlocker();
      this.emit();
    }
  }

  public async toggleMute(): Promise<void> {
    this.mutedState = !this.mutedState;
    this.saveMutedPreference(this.mutedState);

    const ctx = this.ensureGraph();
    if (ctx && !this.mutedState) {
      this.active = true;
      try {
        await ctx.resume();
      } catch {
        // ignore
      }
      if (ctx.state === 'running') {
        this.awaitingGestureState = false;
        this.isPlayingState = true;
        this.startTanpuraDrone(ctx);
        this.scheduleMusicLoop(ctx);
      }
    }

    if (ctx && this.masterGain) {
      const now = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.linearRampToValueAtTime(this.mutedState ? 0 : 0.24, now + 0.25);
    }
    this.emit();
  }

  public stop(): void {
    this.active = false;
    this.isPlayingState = false;
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    for (const d of this.droneNodes) {
      d.stop();
    }
    this.droneNodes = [];
    this.emit();
  }
}

export const hindiBgm = new HindiRagaBgmEngine();
