/** Tiny WebAudio sound engine for VaultRunner. No assets, no dependencies. */

export type SoundName = 'shift' | 'clear' | 'miss' | 'finish' | 'crash' | 'pause';

const NOTES: Record<SoundName, { freq: number; dur: number; type: OscillatorType; gain: number }> = {
  shift: { freq: 520, dur: 0.06, type: 'square', gain: 0.05 },
  clear: { freq: 660, dur: 0.12, type: 'sine', gain: 0.09 },
  miss: { freq: 160, dur: 0.22, type: 'sawtooth', gain: 0.08 },
  finish: { freq: 880, dur: 0.35, type: 'sine', gain: 0.1 },
  crash: { freq: 110, dur: 0.4, type: 'sawtooth', gain: 0.1 },
  pause: { freq: 330, dur: 0.08, type: 'triangle', gain: 0.06 },
};

export class SoundEngine {
  private ctx: AudioContext | null = null;
  muted = false;

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    } catch {
      return null;
    }
    return this.ctx;
  }

  /** Call from a user gesture to unlock the AudioContext. */
  unlock(): void {
    const ctx = this.ensure();
    if (ctx && ctx.state === 'suspended') void ctx.resume();
  }

  play(name: SoundName): void {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const spec = NOTES[name];
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = spec.type;
      osc.frequency.value = spec.freq;
      gain.gain.setValueAtTime(spec.gain, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + spec.dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + spec.dur);
    } catch {
      // ignore audio errors
    }
  }
}
