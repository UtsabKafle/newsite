type SoundName = "move" | "turn" | "win" | "error" | "drop" | "remove" | "click" | "loop";

class SoundEngine {
  private ctx: AudioContext | null = null;
  muted = false;

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === "undefined") return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  private tone(freq: number, start: number, duration: number, type: OscillatorType, volume = 0.07, endFreq?: number) {
    const ctx = this.getContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, ctx.currentTime + start + duration);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime + start);
    gain.gain.exponentialRampToValueAtTime(volume, ctx.currentTime + start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + start);
    osc.stop(ctx.currentTime + start + duration + 0.02);
  }

  play(name: SoundName) {
    if (this.muted) return;
    try {
      switch (name) {
        case "move":
          this.tone(330, 0, 0.09, "sine", 0.05, 440);
          break;
        case "turn":
          this.tone(420, 0, 0.07, "triangle", 0.04, 520);
          break;
        case "loop":
          this.tone(290, 0, 0.05, "triangle", 0.025);
          break;
        case "drop":
          this.tone(520, 0, 0.07, "sine", 0.05, 680);
          break;
        case "remove":
          this.tone(380, 0, 0.1, "sine", 0.05, 220);
          break;
        case "click":
          this.tone(600, 0, 0.045, "sine", 0.035);
          break;
        case "error":
          this.tone(300, 0, 0.28, "sawtooth", 0.05, 110);
          break;
        case "win":
          [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, i * 0.11, 0.3, "triangle", 0.08));
          break;
      }
    } catch {
      // Audio is optional; never interrupt gameplay.
    }
  }
}

export const sound = new SoundEngine();
