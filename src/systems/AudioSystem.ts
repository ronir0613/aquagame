import type { SoundscapeId } from '../types/game';

/**
 * Procedural Web Audio synthesizer for Fish Out.
 * Zero external audio files — features a warm stereo delay/reverb shimmer bus,
 * 6 lush soothing soundscapes (Felt Piano, Rain & Rhodes, Harp & Stream,
 * Ocean Waves, Bubble Glow, Zen Chimes), expressive synthesized cat vocalizations
 * (formant-filtered meows, happy trills/chirps, and 26Hz AM-modulated purrs),
 * plus crisp tactile aquarium SFX. Begins muted until toggled on.
 */

// Lush C-major / F-lydian-inspired soothing chord progression (Hz)
const PIANO_CHORDS: number[][] = [
  [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
  [164.81, 196.0, 246.94, 293.66, 392.0], // Em7
  [146.83, 174.61, 220.0, 261.63, 329.63], // Dm9
  [130.81, 196.0, 246.94, 261.63, 329.63], // Cmaj7
];

const HARP_SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
const CHIME_SCALE = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

class AquariumAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private tankFlowGain: GainNode | null = null;
  private tankFizzGain: GainNode | null = null;
  private lfoOsc: OscillatorNode | null = null;
  private lfoGain: GainNode | null = null;
  private muted = true;
  private sfxEnabled = true;
  private soundscape: SoundscapeId = 'cozy_piano';
  private initialized = false;
  private accentTimer: number | null = null;
  private bubbleLoopTimer: number | null = null;
  private chordIndex = 0;
  private catVoiceIdx = 0;
  private lastClickAt = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.48;
      this.masterGain.connect(this.ctx.destination);
      this.setupWarmReverbBus();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (!this.initialized && this.ctx && this.masterGain) {
      this.initialized = true;
      this.startAmbience();
    }
    return this.ctx;
  }

  /** Soft ping-pong filtered delay network emulating a warm cozy room reverb. */
  private setupWarmReverbBus(): void {
    if (!this.ctx || !this.masterGain) return;
    const send = this.ctx.createGain();
    send.gain.value = 0.42;

    const delayL = this.ctx.createDelay(1.2);
    delayL.delayTime.value = 0.34;
    const delayR = this.ctx.createDelay(1.2);
    delayR.delayTime.value = 0.51;

    const filterL = this.ctx.createBiquadFilter();
    filterL.type = 'lowpass';
    filterL.frequency.value = 1800;
    const filterR = this.ctx.createBiquadFilter();
    filterR.type = 'lowpass';
    filterR.frequency.value = 1550;

    const fbL = this.ctx.createGain();
    fbL.gain.value = 0.38;
    const fbR = this.ctx.createGain();
    fbR.gain.value = 0.36;

    const wetGain = this.ctx.createGain();
    wetGain.gain.value = 0.48;

    send.connect(delayL);
    send.connect(delayR);
    delayL.connect(filterL);
    delayR.connect(filterR);
    filterL.connect(fbL);
    filterR.connect(fbR);
    fbL.connect(delayR);
    fbR.connect(delayL);
    filterL.connect(wetGain);
    filterR.connect(wetGain);
    wetGain.connect(this.masterGain);

    this.reverbSend = send;
  }

  private connectMusical(node: AudioNode, sendLevel = 0.55): void {
    if (!this.masterGain) return;
    node.connect(this.masterGain);
    if (this.reverbSend && this.ctx) {
      const s = this.ctx.createGain();
      s.gain.value = sendLevel;
      node.connect(s);
      s.connect(this.reverbSend);
    }
  }

  private createPinkNoiseBuffer(seconds = 4): AudioBuffer | null {
    if (!this.ctx) return null;
    const size = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, size, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < size; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.015) * 1.4;
    }
    return buffer;
  }

  private startAmbience(): void {
    if (!this.ctx || !this.masterGain) return;
    const buffer = this.createPinkNoiseBuffer(5);
    if (!buffer) return;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    filter.Q.value = 0.7;
    this.ambientFilter = filter;

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.1;
    lfoGain.gain.value = 85;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
    this.lfoOsc = lfo;
    this.lfoGain = lfoGain;

    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0.12;

    noise.connect(filter);
    filter.connect(this.ambientGain);
    this.ambientGain.connect(this.masterGain);
    noise.start();

    // Dedicated living aquarium environment bed:
    // 1) Gentle low canister-filter / underwater laminar current hum
    const flowSrc = this.ctx.createBufferSource();
    flowSrc.buffer = buffer;
    flowSrc.loop = true;
    const flowFilter = this.ctx.createBiquadFilter();
    flowFilter.type = 'lowpass';
    flowFilter.frequency.value = 185;
    flowFilter.Q.value = 0.85;
    const flowLfo = this.ctx.createOscillator();
    const flowLfoGain = this.ctx.createGain();
    flowLfo.frequency.value = 0.16;
    flowLfoGain.gain.value = 42;
    flowLfo.connect(flowLfoGain);
    flowLfoGain.connect(flowFilter.frequency);
    flowLfo.start();

    this.tankFlowGain = this.ctx.createGain();
    this.tankFlowGain.gain.value = 0.11;
    flowSrc.connect(flowFilter);
    flowFilter.connect(this.tankFlowGain);
    this.tankFlowGain.connect(this.masterGain);
    flowSrc.start();

    // 2) Soft water-surface trickle / delicate air-stone shimmer
    const fizzSrc = this.ctx.createBufferSource();
    fizzSrc.buffer = buffer;
    fizzSrc.loop = true;
    const fizzFilter = this.ctx.createBiquadFilter();
    fizzFilter.type = 'bandpass';
    fizzFilter.frequency.value = 2600;
    fizzFilter.Q.value = 0.55;
    const fizzLfo = this.ctx.createOscillator();
    const fizzLfoGain = this.ctx.createGain();
    fizzLfo.frequency.value = 0.31;
    fizzLfoGain.gain.value = 620;
    fizzLfo.connect(fizzLfoGain);
    fizzLfoGain.connect(fizzFilter.frequency);
    fizzLfo.start();

    this.tankFizzGain = this.ctx.createGain();
    this.tankFizzGain.gain.value = 0.022;
    fizzSrc.connect(fizzFilter);
    fizzFilter.connect(this.tankFizzGain);
    this.tankFizzGain.connect(this.masterGain);
    fizzSrc.start();

    this.applySoundscapeParams();
    this.scheduleAccent(250);
    this.scheduleEnvironmentBubble();
  }

  /** Organic micro-bubble pops that keep the aquarium environment sounding genuinely alive. */
  private scheduleEnvironmentBubble(): void {
    if (this.bubbleLoopTimer !== null) {
      window.clearTimeout(this.bubbleLoopTimer);
    }
    const delay = 480 + Math.random() * 1450;
    this.bubbleLoopTimer = window.setTimeout(() => {
      if (!this.muted && this.ctx && this.ctx.state === 'running') {
        this.playAmbientMicroBubble();
        if (Math.random() < 0.38) {
          window.setTimeout(() => this.playAmbientMicroBubble(), 95 + Math.random() * 130);
        }
      }
      this.scheduleEnvironmentBubble();
    }, delay);
  }

  private playAmbientMicroBubble(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const startFreq = 420 + Math.random() * 580;
    const dur = 0.045 + Math.random() * 0.055;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(startFreq * (1.7 + Math.random() * 0.65), now + dur);
    gain.gain.setValueAtTime(0.0004, now);
    gain.gain.linearRampToValueAtTime(0.012 + Math.random() * 0.01, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0004, now + dur + 0.015);
    osc.connect(gain);
    this.connectMusical(gain, 0.3);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private applySoundscapeParams(): void {
    if (!this.ctx || !this.ambientFilter || !this.ambientGain || !this.lfoOsc || !this.lfoGain) {
      return;
    }
    const now = this.ctx.currentTime;
    switch (this.soundscape) {
      case 'cozy_piano':
        this.ambientFilter.type = 'lowpass';
        this.ambientFilter.frequency.setTargetAtTime(240, now, 0.45);
        this.ambientFilter.Q.setTargetAtTime(0.6, now, 0.45);
        this.lfoOsc.frequency.setTargetAtTime(0.08, now, 0.45);
        this.lfoGain.gain.setTargetAtTime(45, now, 0.45);
        this.ambientGain.gain.setTargetAtTime(0.08, now, 0.45);
        break;
      case 'lofi_rain':
        this.ambientFilter.type = 'bandpass';
        this.ambientFilter.frequency.setTargetAtTime(980, now, 0.4);
        this.ambientFilter.Q.setTargetAtTime(0.48, now, 0.4);
        this.lfoOsc.frequency.setTargetAtTime(0.18, now, 0.4);
        this.lfoGain.gain.setTargetAtTime(140, now, 0.4);
        this.ambientGain.gain.setTargetAtTime(0.2, now, 0.4);
        break;
      case 'zen_harp':
        this.ambientFilter.type = 'lowpass';
        this.ambientFilter.frequency.setTargetAtTime(380, now, 0.45);
        this.ambientFilter.Q.setTargetAtTime(0.65, now, 0.45);
        this.lfoOsc.frequency.setTargetAtTime(0.12, now, 0.45);
        this.lfoGain.gain.setTargetAtTime(90, now, 0.45);
        this.ambientGain.gain.setTargetAtTime(0.12, now, 0.45);
        break;
      case 'ocean_waves':
        this.ambientFilter.type = 'lowpass';
        this.ambientFilter.frequency.setTargetAtTime(520, now, 0.5);
        this.ambientFilter.Q.setTargetAtTime(0.7, now, 0.5);
        this.lfoOsc.frequency.setTargetAtTime(0.075, now, 0.5);
        this.lfoGain.gain.setTargetAtTime(350, now, 0.5);
        this.ambientGain.gain.setTargetAtTime(0.26, now, 0.5);
        break;
      case 'aquarium':
        this.ambientFilter.type = 'lowpass';
        this.ambientFilter.frequency.setTargetAtTime(340, now, 0.4);
        this.ambientFilter.Q.setTargetAtTime(0.8, now, 0.4);
        this.lfoOsc.frequency.setTargetAtTime(0.14, now, 0.4);
        this.lfoGain.gain.setTargetAtTime(95, now, 0.4);
        this.ambientGain.gain.setTargetAtTime(0.18, now, 0.4);
        break;
      case 'wind_chimes':
        this.ambientFilter.type = 'lowpass';
        this.ambientFilter.frequency.setTargetAtTime(260, now, 0.45);
        this.ambientFilter.Q.setTargetAtTime(0.6, now, 0.45);
        this.lfoOsc.frequency.setTargetAtTime(0.09, now, 0.45);
        this.lfoGain.gain.setTargetAtTime(60, now, 0.45);
        this.ambientGain.gain.setTargetAtTime(0.09, now, 0.45);
        break;
    }
  }

  private scheduleAccent(customDelayMs?: number): void {
    if (this.accentTimer !== null) {
      window.clearTimeout(this.accentTimer);
    }
    const delay =
      customDelayMs ??
      (this.soundscape === 'cozy_piano'
        ? 4400 + Math.random() * 900
        : this.soundscape === 'lofi_rain'
        ? 3900 + Math.random() * 1100
        : this.soundscape === 'zen_harp'
        ? 1100 + Math.random() * 1200
        : this.soundscape === 'wind_chimes'
        ? 3200 + Math.random() * 2600
        : this.soundscape === 'ocean_waves'
        ? 4800 + Math.random() * 2400
        : 1500 + Math.random() * 2400);

    this.accentTimer = window.setTimeout(() => {
      if (!this.muted && this.ctx && this.ctx.state === 'running') {
        switch (this.soundscape) {
          case 'cozy_piano':
            this.playFeltChord(false);
            break;
          case 'lofi_rain':
            this.playFeltChord(true);
            this.playRainDrop();
            window.setTimeout(() => this.playRainDrop(), 650 + Math.random() * 600);
            window.setTimeout(() => this.playRainDrop(), 1600 + Math.random() * 700);
            break;
          case 'zen_harp':
            this.playHarpPhrase();
            break;
          case 'ocean_waves':
            this.playWarmPadSwell();
            break;
          case 'aquarium':
            this.playBubble();
            break;
          case 'wind_chimes':
            this.playSingingBowl();
            window.setTimeout(() => this.playChimeNote(), 1100 + Math.random() * 900);
            break;
        }
      }
      this.scheduleAccent();
    }, delay);
  }

  public setSoundscape(id: SoundscapeId): void {
    this.soundscape = id;
    if (this.initialized) {
      this.applySoundscapeParams();
      this.scheduleAccent(120);
    }
  }

  public getSoundscape(): SoundscapeId {
    return this.soundscape;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (!muted) {
      const ctx = this.ensureContext();
      if (ctx && this.masterGain) {
        this.masterGain.gain.setTargetAtTime(0.48, ctx.currentTime, 0.08);
      }
    } else if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlockAudio(): void {
    this.ensureContext();
  }

  /** Warm felt-piano / mellow Rhodes chord with delicate top melody note. */
  private playFeltChord(isRhodes: boolean): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;
    const chord = PIANO_CHORDS[this.chordIndex % PIANO_CHORDS.length];
    this.chordIndex++;
    const now = ctx.currentTime;

    chord.forEach((freq, idx) => {
      const t = now + idx * (isRhodes ? 0.045 : 0.085);
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sine';
      overtone.type = 'triangle';
      const detune = (Math.random() - 0.5) * 4;
      osc.frequency.setValueAtTime(freq, t);
      osc.detune.value = detune;
      overtone.frequency.setValueAtTime(isRhodes ? freq * 2 : freq * 1.003, t);
      overtone.detune.value = -detune;

      const overtoneGain = ctx.createGain();
      overtoneGain.gain.value = isRhodes ? 0.09 : 0.14;

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(isRhodes ? 1200 : 980, t);
      filter.frequency.exponentialRampToValueAtTime(420, t + 3.2);

      const peak = idx === 0 ? 0.065 : 0.045;
      gain.gain.setValueAtTime(0.0005, t);
      gain.gain.linearRampToValueAtTime(peak, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0004, t + 4.4);

      osc.connect(filter);
      overtone.connect(overtoneGain);
      overtoneGain.connect(filter);
      filter.connect(gain);
      this.connectMusical(gain, 0.72);

      osc.start(t);
      overtone.start(t);
      osc.stop(t + 4.6);
      overtone.stop(t + 4.6);
    });

    // Sparse delicate top melody sparkle
    if (Math.random() > 0.25) {
      const melFreq = chord[chord.length - 1] * (Math.random() > 0.5 ? 2 : 1.5);
      const t = now + 1.35 + Math.random() * 0.6;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(melFreq, t);
      g.gain.setValueAtTime(0.0005, t);
      g.gain.linearRampToValueAtTime(0.028, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0004, t + 2.6);
      osc.connect(g);
      this.connectMusical(g, 0.85);
      osc.start(t);
      osc.stop(t + 2.8);
    }
  }

  /** Delicate plucked pentatonic harp motif flowing through warm reverb. */
  private playHarpPhrase(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const noteCount = 1 + Math.floor(Math.random() * 3);
    const startIdx = Math.floor(Math.random() * (HARP_SCALE.length - 2));
    for (let i = 0; i < noteCount; i++) {
      const idx = Math.min(HARP_SCALE.length - 1, startIdx + (Math.random() > 0.35 ? i : -i + 1));
      const freq = HARP_SCALE[Math.max(0, idx)];
      const t = now + i * (0.28 + Math.random() * 0.16);
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, t);
      filter.frequency.exponentialRampToValueAtTime(520, t + 2.0);
      g.gain.setValueAtTime(0.0005, t);
      g.gain.linearRampToValueAtTime(0.052, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0004, t + 2.4);
      osc.connect(filter);
      filter.connect(g);
      this.connectMusical(g, 0.82);
      osc.start(t);
      osc.stop(t + 2.5);
    }
  }

  /** Slow breathing harmonic pad swell layered behind ocean waves. */
  private playWarmPadSwell(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;
    const chord = PIANO_CHORDS[this.chordIndex % PIANO_CHORDS.length].slice(0, 3);
    this.chordIndex++;
    const now = ctx.currentTime;
    chord.forEach((freq) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(480, now);
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(0.032, now + 2.1);
      g.gain.exponentialRampToValueAtTime(0.0004, now + 5.8);
      osc.connect(filter);
      filter.connect(g);
      this.connectMusical(g, 0.78);
      osc.start(now);
      osc.stop(now + 6.0);
    });
  }

  /** Resonant Tibetan singing bowl harmonic tone. */
  private playSingingBowl(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const roots = [196.0, 220.0, 261.63, 293.66];
    const base = roots[Math.floor(Math.random() * roots.length)];
    [1, 2.71, 4.92].forEach((ratio, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * ratio, now);
      const amp = idx === 0 ? 0.05 : idx === 1 ? 0.018 : 0.008;
      g.gain.setValueAtTime(0.0004, now);
      g.gain.linearRampToValueAtTime(amp, now + 0.35);
      g.gain.exponentialRampToValueAtTime(0.0003, now + 4.8 - idx * 0.8);
      osc.connect(g);
      this.connectMusical(g, 0.75);
      osc.start(now);
      osc.stop(now + 5.0);
    });
  }

  private playRainDrop(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const freq = 900 + Math.random() * 1400;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.55, now + 0.055);
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(0.018, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.065);
    osc.connect(gain);
    this.connectMusical(gain, 0.35);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  private playChimeNote(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;
    const freq = CHIME_SCALE[Math.floor(Math.random() * CHIME_SCALE.length)];
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(0.04, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0004, now + 2.8);
    osc.connect(gain);
    this.connectMusical(gain, 0.8);
    osc.start(now);
    osc.stop(now + 3.0);
  }

  public playBubble(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const startFreq = 320 + Math.random() * 280;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 1.85, now + 0.09);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.11);

    osc.connect(gain);
    this.connectMusical(gain, 0.25);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playFoodDrop(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520 + Math.random() * 80, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.08);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playBite(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680 + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.05, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /** Satisfying layered tactile click: crisp transient tick + warm rounded glass-wood body. */
  public playClick(): void {
    if (this.muted || !this.sfxEnabled) return;
    const nowMs = performance.now();
    if (nowMs - this.lastClickAt < 45) return;
    this.lastClickAt = nowMs;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const jitter = 0.96 + Math.random() * 0.08;

    // 1) Warm wooden/marimba body
    const body = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    body.type = 'sine';
    body.frequency.setValueAtTime(520 * jitter, now);
    body.frequency.exponentialRampToValueAtTime(240 * jitter, now + 0.042);
    bodyGain.gain.setValueAtTime(0.001, now);
    bodyGain.gain.linearRampToValueAtTime(0.095, now + 0.004);
    bodyGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.055);
    body.connect(bodyGain);
    this.connectMusical(bodyGain, 0.14);
    body.start(now);
    body.stop(now + 0.06);

    // 2) Crisp tactile mechanical transient click
    const tick = ctx.createOscillator();
    const tickFilter = ctx.createBiquadFilter();
    const tickGain = ctx.createGain();
    tick.type = 'triangle';
    tick.frequency.setValueAtTime(1680 * jitter, now);
    tick.frequency.exponentialRampToValueAtTime(760 * jitter, now + 0.014);
    tickFilter.type = 'highpass';
    tickFilter.frequency.value = 950;
    tickGain.gain.setValueAtTime(0.001, now);
    tickGain.gain.linearRampToValueAtTime(0.055, now + 0.002);
    tickGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.019);
    tick.connect(tickFilter);
    tickFilter.connect(tickGain);
    tickGain.connect(this.masterGain);
    tick.start(now);
    tick.stop(now + 0.024);
  }

  /** Pleasant ascending/descending two-note chime for switches & toggles. */
  public playToggle(isOn: boolean): void {
    if (this.muted || !this.sfxEnabled) return;
    const nowMs = performance.now();
    this.lastClickAt = nowMs;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const pair = isOn ? [523.25, 659.25] : [493.88, 392.0];
    pair.forEach((freq, idx) => {
      const t = now + idx * 0.042;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.065, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.14);
      osc.connect(g);
      this.connectMusical(g, 0.25);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  /** Refined airy monochrome sonic logo when entering from the LastVector Game Studio intro screen. */
  public playIntroChime(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const chord = [196.0, 293.66, 392.0, 587.33];
    chord.forEach((freq, idx) => {
      const t = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx < 2 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0005, t);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.075 : 0.048, t + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 1.85);
      osc.connect(g);
      this.connectMusical(g, 0.72);
      osc.start(t);
      osc.stop(t + 1.95);
    });
  }

  public playWaterClean(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.075, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.35);
      osc.connect(gain);
      this.connectMusical(gain, 0.5);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  public playDiscovery(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.095;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.1, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.55);
      osc.connect(gain);
      this.connectMusical(gain, 0.6);
      osc.start(t);
      osc.stop(t + 0.6);
    });
  }

  public playPet(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const notes = [587.33, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.07, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playPearlPop(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const notes = [659.25, 880, 1174.66, 1318.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.05;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.085, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.34);
      osc.connect(gain);
      this.connectMusical(gain, 0.55);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public playAlert(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const notes = [330, 261.63];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.16;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.075, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.34);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public playScrub(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.16);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.18);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  /** Realistic expressive formant-filtered cat meow ("mee-ow!"). */
  public playCatMeow(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const base = 540 + Math.random() * 110;

    // Harmonic laryngeal source (sawtooth blended with soft triangle)
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    osc.type = 'sawtooth';
    sub.type = 'triangle';

    // Characteristic rising-then-falling cat pitch contour
    osc.frequency.setValueAtTime(base * 0.88, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.42, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(base * 1.18, now + 0.34);
    osc.frequency.exponentialRampToValueAtTime(base * 0.72, now + 0.56);

    sub.frequency.setValueAtTime(base * 0.88, now);
    sub.frequency.exponentialRampToValueAtTime(base * 1.42, now + 0.14);
    sub.frequency.exponentialRampToValueAtTime(base * 1.18, now + 0.34);
    sub.frequency.exponentialRampToValueAtTime(base * 0.72, now + 0.56);

    // Moving dual vocal formant filters (ee -> aa -> ow)
    const formant1 = ctx.createBiquadFilter();
    formant1.type = 'bandpass';
    formant1.Q.value = 3.2;
    formant1.frequency.setValueAtTime(750, now);
    formant1.frequency.exponentialRampToValueAtTime(1650, now + 0.15);
    formant1.frequency.exponentialRampToValueAtTime(980, now + 0.38);
    formant1.frequency.exponentialRampToValueAtTime(620, now + 0.56);

    const formant2 = ctx.createBiquadFilter();
    formant2.type = 'bandpass';
    formant2.Q.value = 4.0;
    formant2.frequency.setValueAtTime(2100, now);
    formant2.frequency.exponentialRampToValueAtTime(2650, now + 0.15);
    formant2.frequency.exponentialRampToValueAtTime(1450, now + 0.5);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0008, now);
    env.gain.linearRampToValueAtTime(0.11, now + 0.06);
    env.gain.setValueAtTime(0.095, now + 0.32);
    env.gain.exponentialRampToValueAtTime(0.0006, now + 0.58);

    const f2Gain = ctx.createGain();
    f2Gain.gain.value = 0.45;

    osc.connect(formant1);
    sub.connect(formant1);
    osc.connect(formant2);
    formant1.connect(env);
    formant2.connect(f2Gain);
    f2Gain.connect(env);
    this.connectMusical(env, 0.25);

    osc.start(now);
    sub.start(now);
    osc.stop(now + 0.62);
    sub.stop(now + 0.62);
  }

  /** Happy friendly cat trill / chirp ("mrrp!"). */
  public playCatChirp(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = 'triangle';
    const start = 480 + Math.random() * 90;
    osc.frequency.setValueAtTime(start, now);
    osc.frequency.exponentialRampToValueAtTime(start * 1.95, now + 0.19);

    // Classic rapid rolling "r" trill modulation
    vib.type = 'sine';
    vib.frequency.value = 32;
    vibGain.gain.value = 55;
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);

    filter.type = 'bandpass';
    filter.Q.value = 2.4;
    filter.frequency.setValueAtTime(920, now);
    filter.frequency.exponentialRampToValueAtTime(1950, now + 0.19);

    env.gain.setValueAtTime(0.0008, now);
    env.gain.linearRampToValueAtTime(0.12, now + 0.035);
    env.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);

    osc.connect(filter);
    filter.connect(env);
    this.connectMusical(env, 0.22);

    osc.start(now);
    vib.start(now);
    osc.stop(now + 0.24);
    vib.stop(now + 0.24);
  }

  /** Deep cozy dual-layer cat purr (26Hz AM rumble + soft breathy nasal puff). */
  public playPurr(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(26, now);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(52, now);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(25, now);
    lfoGain.gain.setValueAtTime(0.055, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(190, now);
    filter.Q.value = 2.0;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.12);
    gain.gain.setValueAtTime(0.095, now + 0.72);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.15);

    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc2.start(now);
    lfo.start(now);
    osc.stop(now + 1.18);
    osc2.stop(now + 1.18);
    lfo.stop(now + 1.18);
  }

  /** Cycles naturally through expressive cat vocalizations when petting. */
  public playCatVocalization(): void {
    const idx = this.catVoiceIdx++ % 4;
    if (idx === 0) {
      this.playCatChirp();
    } else if (idx === 1) {
      this.playPurr();
    } else if (idx === 2) {
      this.playCatMeow();
    } else {
      this.playCatChirp();
      window.setTimeout(() => this.playPurr(), 210);
    }
  }

  public playShutter(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    [980, 620].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.35, t + 0.035);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.08, t + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.04);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.045);
    });
  }

  public dispose(): void {
    if (this.accentTimer !== null) {
      window.clearTimeout(this.accentTimer);
      this.accentTimer = null;
    }
    if (this.bubbleLoopTimer !== null) {
      window.clearTimeout(this.bubbleLoopTimer);
      this.bubbleLoopTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.initialized = false;
  }
}

export const audioEngine = new AquariumAudioEngine();
