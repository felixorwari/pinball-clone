/** Tiny synthesized sound effects (no assets). The AudioContext is created on the first user gesture. */
export class Sound {
  private ctx?: AudioContext;

  unlock(): void {
    this.ctx ??= new AudioContext({ latencyHint: 'interactive' });
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private blip(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  bumper(): void { this.blip(620, 0.09, 'triangle', 0.12, 980); }
  flipper(): void { this.blip(150, 0.05, 'square', 0.05, 90); }
  launch(): void { this.blip(220, 0.25, 'sawtooth', 0.07, 700); }
  drain(): void { this.blip(300, 0.5, 'sawtooth', 0.08, 60); }
}
