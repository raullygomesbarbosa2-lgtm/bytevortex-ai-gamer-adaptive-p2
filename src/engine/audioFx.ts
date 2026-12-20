class RetroAudioFx {
  private ctx: AudioContext | null = null;
  public enabled = true;
  public volume = 0.4;

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    gainScale = 1
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + durationSec);

      const peak = Math.max(0.01, this.volume * 0.25 * gainScale);
      gain.gain.setValueAtTime(peak, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec);
    } catch {
      // Ignore audio autoplay blocks
    }
  }

  public hitLight() {
    this.playTone(420, 140, 0.08, 'square', 0.9);
  }

  public hitHeavy() {
    this.playTone(260, 65, 0.16, 'sawtooth', 1.2);
  }

  public block() {
    this.playTone(680, 520, 0.06, 'triangle', 0.8);
  }

  public specialWave() {
    this.playTone(300, 920, 0.18, 'sawtooth', 1.0);
  }

  public roundKo() {
    this.playTone(520, 110, 0.35, 'sawtooth', 1.25);
    setTimeout(() => this.playTone(330, 80, 0.3, 'square', 0.9), 110);
  }

  public victoryChime() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, n * 1.01, 0.14, 'square', 0.85), idx * 90);
    });
  }

  public uiClick() {
    this.playTone(740, 960, 0.045, 'triangle', 0.55);
  }
}

export const retroAudio = new RetroAudioFx();
