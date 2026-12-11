class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureCtx();
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.1
  ) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(24, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, filterFreq: number, gainPeak = 0.07) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.3;

    const gain = ctx.createGain();
    gain.gain.value = gainPeak;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  public step() {
    this.playNoise(0.04, 460, 0.035);
  }

  public jump() {
    this.playTone(190, 360, 0.12, 'sine', 0.07);
  }

  public land() {
    this.playTone(120, 48, 0.09, 'triangle', 0.09);
  }

  public slash(heavy = false) {
    if (heavy) {
      this.playNoise(0.2, 750, 0.11);
      this.playTone(180, 68, 0.18, 'sawtooth', 0.08);
    } else {
      this.playNoise(0.11, 1850, 0.08);
      this.playTone(420, 180, 0.1, 'triangle', 0.05);
    }
  }

  public hit(armored = false) {
    if (armored) {
      this.playTone(760, 420, 0.12, 'square', 0.07);
    } else {
      this.playTone(165, 55, 0.16, 'sawtooth', 0.11);
      this.playNoise(0.1, 680, 0.08);
    }
  }

  public parry() {
    this.playTone(1380, 960, 0.22, 'square', 0.08);
    this.playTone(2100, 1520, 0.24, 'sine', 0.09);
  }

  public formShift(form: 'EXILE' | 'WRAITH' | 'ASCETIC') {
    if (form === 'WRAITH') {
      this.playTone(220, 660, 0.25, 'sawtooth', 0.08);
    } else if (form === 'ASCETIC') {
      this.playTone(160, 72, 0.28, 'triangle', 0.12);
    } else {
      this.playTone(330, 495, 0.18, 'sine', 0.08);
    }
  }

  public weaponSwap() {
    this.playTone(540, 1120, 0.14, 'triangle', 0.07);
  }

  public dash() {
    this.playNoise(0.14, 1400, 0.08);
    this.playTone(300, 140, 0.12, 'sine', 0.06);
  }

  public recallPulse() {
    this.playTone(540, 270, 0.15, 'sine', 0.05);
  }

  public stasisDome() {
    this.playTone(440, 220, 0.45, 'sine', 0.1);
    this.playTone(880, 440, 0.5, 'triangle', 0.07);
  }

  public sandStrike() {
    this.playNoise(0.26, 980, 0.12);
    this.playTone(280, 110, 0.28, 'sawtooth', 0.09);
  }

  public cloneSpawn() {
    this.playTone(392, 784, 0.24, 'sine', 0.08);
  }

  public cloneBlast() {
    this.playNoise(0.28, 620, 0.12);
    this.playTone(260, 58, 0.3, 'sawtooth', 0.11);
  }

  public urnBreak() {
    this.playNoise(0.16, 2200, 0.08);
    this.playTone(640, 960, 0.16, 'sine', 0.07);
  }

  public checkpoint() {
    this.playTone(392, 587.33, 0.22, 'sine', 0.08);
    setTimeout(() => this.playTone(587.33, 783.99, 0.28, 'sine', 0.08), 110);
  }

  public portalEnter() {
    this.playTone(330, 880, 0.4, 'triangle', 0.1);
  }

  public death() {
    this.playTone(210, 52, 0.55, 'sawtooth', 0.12);
  }

  public victory() {
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, n * 1.01, 0.32, 'triangle', 0.09), idx * 130);
    });
  }

  public cutsceneRiser() {
    this.playTone(65, 220, 0.85, 'sawtooth', 0.055);
    this.playTone(130, 390, 0.85, 'sine', 0.06);
  }

  public dramaticImpact() {
    this.playTone(95, 32, 0.55, 'sawtooth', 0.13);
    this.playNoise(0.32, 360, 0.11);
  }

  public dialogueTick() {
    this.playTone(640, 520, 0.025, 'sine', 0.018);
  }
}

export const sound = new SoundEngine();
