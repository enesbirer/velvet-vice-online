/**
 * VELVET VICE — Procedural Web Audio Engine
 * Zero external copyrighted files; unlocks cleanly on first user interaction.
 */
class CasinoAudio {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientStarted = false;
  private muted = false;
  private musicVolume = 0.35;
  private sfxVolume = 0.75;
  private unlocked = false;

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    if (!this.ambientStarted && !this.muted) {
      this.startAmbientLounge();
    }
  }

  private applyVolumes(): void {
    if (!this.musicGain || !this.sfxGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.musicGain.gain.setTargetAtTime(this.muted ? 0 : this.musicVolume * 0.22, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume * 0.65, now, 0.04);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyVolumes();
    if (!muted && this.unlocked && !this.ambientStarted) {
      this.startAmbientLounge();
    }
  }

  setMusicVolume(vol: number): void {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    this.applyVolumes();
  }

  setSfxVolume(vol: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    this.applyVolumes();
  }

  private startAmbientLounge(): void {
    if (!this.ctx || !this.musicGain || this.ambientStarted) return;
    this.ambientStarted = true;

    // Dark smoky minor-9th casino drone pad
    const freqs = [110, 130.81, 164.81, 196, 246.94];
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    filter.Q.value = 1.2;
    filter.connect(this.musicGain);

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 120;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      osc.detune.value = (idx - 2) * 3.5;
      gain.gain.value = 0.09 / freqs.length;
      osc.connect(gain);
      gain.connect(filter);
      osc.start();
    });
  }

  private ensureReady(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx || !this.sfxGain) return null;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playNoiseBurst(duration: number, filterFreq: number, volume = 0.4, q = 1.5): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxGain) return;
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / sampleCount, 1.8);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = q;

    const gain = ctx.createGain();
    gain.gain.value = volume;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start();
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.25,
    endFreq?: number,
    delay = 0,
  ): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxGain) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  click(): void {
    this.playTone(720, 0.055, 'triangle', 0.14, 420);
  }

  chipClink(): void {
    this.playTone(2150, 0.06, 'sine', 0.14, 1800);
    this.playTone(3200, 0.05, 'triangle', 0.08, 2800, 0.02);
  }

  cardSelect(): void {
    this.playNoiseBurst(0.045, 2200, 0.22, 2.5);
  }

  cardPlace(): void {
    this.playNoiseBurst(0.09, 950, 0.52, 1.2);
    this.playTone(135, 0.08, 'sine', 0.22, 65);
  }

  cardShuffle(): void {
    for (let i = 0; i < 6; i++) {
      setTimeout(() => {
        this.playNoiseBurst(0.04, 1600 + i * 180, 0.26, 2.0);
      }, i * 42);
    }
  }

  diceRoll(): void {
    for (let i = 0; i < 7; i++) {
      setTimeout(() => {
        this.playNoiseBurst(0.038, 1200 + Math.random() * 1400, 0.34, 3.0);
        this.playTone(300 + Math.random() * 500, 0.03, 'triangle', 0.08);
      }, i * 55);
    }
  }

  challenge(): void {
    this.playTone(95, 0.45, 'sawtooth', 0.3, 45);
    this.playTone(190, 0.35, 'triangle', 0.26, 90, 0.02);
    this.playNoiseBurst(0.22, 420, 0.4, 0.8);
  }

  revealTruth(): void {
    this.playTone(523.25, 0.28, 'triangle', 0.22);
    this.playTone(659.25, 0.34, 'triangle', 0.22, undefined, 0.09);
    this.playTone(783.99, 0.48, 'sine', 0.24, undefined, 0.18);
  }

  revealBluff(): void {
    this.playTone(233.08, 0.26, 'sawtooth', 0.2, 185);
    this.playTone(164.81, 0.42, 'sawtooth', 0.22, 110, 0.12);
  }

  strike(): void {
    this.playTone(88, 0.38, 'sine', 0.45, 36);
    this.playNoiseBurst(0.18, 280, 0.38, 0.9);
  }

  elimination(): void {
    this.playTone(146.83, 0.55, 'sawtooth', 0.25, 65);
    this.playTone(110, 0.8, 'triangle', 0.28, 55, 0.18);
  }

  victory(): void {
    const notes = [392.0, 493.88, 587.33, 783.99, 987.77];
    notes.forEach((n, i) => {
      this.playTone(n, 0.45, 'triangle', 0.22, undefined, i * 0.1);
    });
  }

  defeat(): void {
    const notes = [293.66, 261.63, 233.08, 196.0];
    notes.forEach((n, i) => {
      this.playTone(n, 0.45, 'triangle', 0.2, undefined, i * 0.16);
    });
  }
}

export const audio = new CasinoAudio();
