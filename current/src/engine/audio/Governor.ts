// ============================================================================
// GOVERNOR.TS — Energy conservation + polarity-flip safety system
// ============================================================================

import type { GovernorState } from '../../types/engine';

interface GovernorConfig {
  rmsThreshold:  number;   // default 0.90 — enter Contain above this
  flipThreshold: number;   // default 0.97 — enter Flip above this
  holdInMs:      number;   // ms above flipThreshold before flipping
  minFlipMs:     number;   // minimum time to stay in Flip state
  holdOutMs:     number;   // ms below threshold before exiting Flip
}

const DEFAULTS: GovernorConfig = {
  rmsThreshold:  0.90,
  flipThreshold: 0.97,
  holdInMs:      350,
  minFlipMs:     1500,
  holdOutMs:     500,
};

export class Governor {
  private config: GovernorConfig;
  private state: GovernorState = 'normal';
  private flippedEdgeIds: Set<string> = new Set();

  // Timing state
  private aboveFlipSince: number | null = null;
  private inFlipSince:    number | null = null;
  private belowNormalSince: number | null = null;

  // Callbacks
  onStateChange?: (state: GovernorState, flippedEdges: string[]) => void;

  constructor(config: Partial<GovernorConfig> = {}) {
    this.config = { ...DEFAULTS, ...config };
  }

  /** Call each frame with current RMS (0–1) and candidate feedback edge IDs */
  update(rms: number, feedbackEdgeIds: string[], nowMs: number): void {
    const { rmsThreshold, flipThreshold, holdInMs, minFlipMs, holdOutMs } = this.config;

    switch (this.state) {
      case 'normal':
        if (rms > rmsThreshold) {
          this.setState('contain', nowMs);
        }
        break;

      case 'contain': {
        if (rms < rmsThreshold) {
          this.setState('normal', nowMs);
          break;
        }
        if (rms > flipThreshold) {
          if (this.aboveFlipSince === null) {
            this.aboveFlipSince = nowMs;
          } else if (nowMs - this.aboveFlipSince > holdInMs) {
            this.enterFlip(feedbackEdgeIds, nowMs);
          }
        } else {
          this.aboveFlipSince = null;
        }
        break;
      }

      case 'flip': {
        if (this.inFlipSince === null) break;
        const timeInFlip = nowMs - this.inFlipSince;
        if (timeInFlip < minFlipMs) break; // honour minimum flip duration

        if (rms < rmsThreshold) {
          if (this.belowNormalSince === null) {
            this.belowNormalSince = nowMs;
          } else if (nowMs - this.belowNormalSince > holdOutMs) {
            this.exitFlip(nowMs);
          }
        } else {
          this.belowNormalSince = null;
        }
        break;
      }
    }
  }

  getState(): GovernorState { return this.state; }
  getFlippedEdgeIds(): string[] { return [...this.flippedEdgeIds]; }

  // ── Private helpers ──────────────────────────────────────────────────────

  private setState(next: GovernorState, _nowMs: number): void {
    if (this.state === next) return;
    this.state = next;
    this.aboveFlipSince   = null;
    this.belowNormalSince = null;
    this.onStateChange?.(this.state, this.getFlippedEdgeIds());
  }

  private enterFlip(feedbackEdgeIds: string[], nowMs: number): void {
    this.state        = 'flip';
    this.inFlipSince  = nowMs;
    this.aboveFlipSince = null;
    // Flip at most 2 feedback edges (the ones contributing most)
    this.flippedEdgeIds = new Set(feedbackEdgeIds.slice(0, 2));
    this.onStateChange?.(this.state, this.getFlippedEdgeIds());
  }

  private exitFlip(nowMs: number): void {
    this.state        = 'normal';
    this.inFlipSince  = null;
    this.belowNormalSince = null;
    this.flippedEdgeIds.clear();
    this.onStateChange?.(this.state, []);
    void nowMs;
  }

  /** "Panic" — immediately clear all flips and mute feedback edges */
  panic(): void {
    this.state = 'normal';
    this.flippedEdgeIds.clear();
    this.aboveFlipSince   = null;
    this.inFlipSince      = null;
    this.belowNormalSince = null;
    this.onStateChange?.('normal', []);
  }
}
