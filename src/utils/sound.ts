// Subtle Web Audio tactile studio soundscape (muted by default until user enables)
class StudioSoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = false;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    if (next && !this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended' && next) {
      this.ctx.resume().catch(() => {});
    }
    if (next) {
      this.playChime(523.25, 0.08, 0.04);
    }
  }

  public playTick(): void {
    if (!this.enabled || !this.ctx) return;
    this.playChime(320, 0.04, 0.02);
  }

  public playSlide(): void {
    if (!this.enabled || !this.ctx) return;
    this.playChime(220, 0.14, 0.03);
    setTimeout(() => this.playChime(330, 0.16, 0.02), 45);
  }

  public playAdd(): void {
    if (!this.enabled || !this.ctx) return;
    this.playChime(440, 0.11, 0.035);
    setTimeout(() => this.playChime(659.25, 0.18, 0.03), 65);
  }

  public playEffect(): void {
    if (!this.enabled || !this.ctx) return;
    this.playChime(392, 0.22, 0.025);
  }

  private playChime(freq: number, duration: number, peakGain: number): void {
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.015, now + duration);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore audio errors on restricted devices
    }
  }
}

export const soundEngine = new StudioSoundEngine();
