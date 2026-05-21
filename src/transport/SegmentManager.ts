// ============================================================================
// SEGMENTMANAGER.TS — Loop growth rules + 10-minute hard cap
// ============================================================================

import type { TransportConfig } from '../types/patch';

/** Returns the max allowed beats for a given BPM (wall-clock cap: 600s) */
export function computeMaxBeats(bpm: number): number {
  return Math.floor(600 * bpm / 60);
}

/** Grow loop by one step (default +16 beats).
 *  Returns the new loopBeats value, clamped to max. */
export function growLoop(transport: TransportConfig, stepBeats = 16): number {
  const max = computeMaxBeats(transport.bpm);
  return Math.min(transport.loopBeats + stepBeats, max);
}

/** Shrink loop by one step. Minimum 4 beats. */
export function shrinkLoop(transport: TransportConfig, stepBeats = 16): number {
  return Math.max(transport.loopBeats - stepBeats, 4);
}

/** Clamp loopBeats to the [4, maxBeats] range */
export function clampLoopBeats(transport: TransportConfig, requested: number): number {
  const max = computeMaxBeats(transport.bpm);
  return Math.max(4, Math.min(requested, max));
}

/** Convert beats to seconds */
export function beatsToSeconds(beats: number, bpm: number): number {
  return beats * 60 / bpm;
}

/** Convert seconds to beats */
export function secondsToBeats(seconds: number, bpm: number): number {
  return seconds * bpm / 60;
}
