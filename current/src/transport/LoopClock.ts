// ============================================================================
// LOOPCLOCK.TS — Authoritative loop position, tick emitter
// Uses AudioContext.currentTime as clock source — never Date.now()
// ============================================================================

import type { TickEvent } from '../types/transport';

type TickCallback = (event: TickEvent) => void;

export class LoopClock {
  private ctx: AudioContext | null  = null;
  private _isPlaying = false;
  private startTime  = 0;       // ctx.currentTime when play pressed
  private startBeat  = 0;       // beat offset when play pressed
  private rafId      = 0;

  bpm:       number = 96;
  loopBeats: number = 32;

  private listeners: Set<TickCallback> = new Set();

  // ── Public API ──────────────────────────────────────────────────────────

  setContext(ctx: AudioContext): void { this.ctx = ctx; }

  play(beatOffset = 0): void {
    if (!this.ctx || this._isPlaying) return;
    this._isPlaying = true;
    this.startTime  = this.ctx.currentTime;
    this.startBeat  = beatOffset;
    this.tick();
  }

  stop(): void {
    this._isPlaying = false;
    if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = 0; }
  }

  get isPlaying(): boolean { return this._isPlaying; }

  /** Current beat (0 to loopBeats, wraps) */
  get currentBeat(): number {
    if (!this.ctx || !this._isPlaying) return this.startBeat;
    const elapsed    = this.ctx.currentTime - this.startTime;
    const beatsElapsed = elapsed * this.bpm / 60;
    return (this.startBeat + beatsElapsed) % this.loopBeats;
  }

  get currentTime(): number { return this.ctx?.currentTime ?? 0; }

  addListener(cb: TickCallback): void    { this.listeners.add(cb); }
  removeListener(cb: TickCallback): void { this.listeners.delete(cb); }

  // ── Internal ─────────────────────────────────────────────────────────────

  private tick(): void {
    if (!this._isPlaying || !this.ctx) return;

    const beat    = this.currentBeat;
    const bar     = Math.floor(beat / 4);
    const phase   = (beat % 4) / 4;

    const event: TickEvent = {
      beat,
      time:      this.ctx.currentTime,
      phase,
      barNumber: bar,
    };

    for (const cb of this.listeners) {
      try { cb(event); } catch { /* isolate listener errors */ }
    }

    this.rafId = requestAnimationFrame(() => this.tick());
  }
}

export const loopClock = new LoopClock();
