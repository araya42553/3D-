export class SoundEngine {
  private ctx: AudioContext | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private enabled = true;
  private initialized = false;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.setupRainLoop();
      this.initialized = true;
    } catch {
      // Web Audio blocked or unavailable
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(enabled ? 0.04 : 0, this.ctx.currentTime, 0.15);
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private setupRainLoop(): void {
    if (!this.ctx) return;
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);

    // Soft pink-ish noise for gentle stylized rain
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.18) * 0.5;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    filter.Q.value = 0.7;

    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start();

    this.rainFilter = filter;
    this.rainGain = gain;
  }

  public setRainLevel(intensityRatio: number): void {
    if (!this.ctx || !this.rainGain || !this.rainFilter) return;
    const clamped = Math.max(0, Math.min(1, intensityRatio));
    const targetGain = this.enabled ? clamped * 0.055 : 0;
    this.rainGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.25);
    this.rainFilter.frequency.setTargetAtTime(850 + clamped * 650, this.ctx.currentTime, 0.25);
  }

  public playClearDrain(): void {
    this.playNotes([420, 560, 740], 'triangle', 0.08, 0.065);
  }

  public playBuildPond(): void {
    this.playNotes([300, 440, 587], 'sine', 0.11, 0.075);
  }

  public playPlacePump(): void {
    this.playNotes([220, 330, 495], 'square', 0.06, 0.04);
  }

  public playBuildSlope(): void {
    this.playNotes([500, 660], 'triangle', 0.07, 0.06);
  }

  public playError(): void {
    this.playNotes([190, 150], 'sawtooth', 0.08, 0.045);
  }

  public playVictory(): void {
    this.playNotes([523.25, 659.25, 783.99, 1046.5], 'triangle', 0.16, 0.09);
  }

  public playDefeat(): void {
    this.playNotes([349.23, 311.13, 261.63], 'sine', 0.18, 0.08);
  }

  private playNotes(
    freqs: number[],
    type: OscillatorType,
    duration: number,
    volume: number
  ): void {
    if (!this.enabled || !this.ctx) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    freqs.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + idx * 0.065);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.065);
      gain.gain.exponentialRampToValueAtTime(volume, now + idx * 0.065 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.065 + duration + 0.1);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + duration + 0.14);
    });
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
