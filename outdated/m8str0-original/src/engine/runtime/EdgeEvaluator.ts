// ============================================================================
// EDGEEVALUATOR.TS — Slew (EMA) + gain + polarity per edge
// ============================================================================

import type { Edge } from '../../types/patch';

// Per-edge slew state (keyed by edge ID)
const slewState = new Map<string, number>();

/**
 * Apply slew (EMA), gain, polarity and optional clamp to a raw value.
 * dt: seconds since last frame
 */
export function evaluateEdge(edge: Edge, rawValue: number, dt: number): number {
  const { id, gain, polarity, slewMs, clamp: clampRange, enabled } = edge;
  if (!enabled) return 0;

  // Slew — exponential moving average
  let value = rawValue * gain * polarity;
  if (slewMs > 0) {
    const alpha = 1 - Math.exp(-dt * 1000 / slewMs);
    const prev  = slewState.get(id) ?? value;
    value = prev + alpha * (value - prev);
    slewState.set(id, value);
  }

  // Clamp
  if (clampRange) {
    value = Math.max(clampRange.min, Math.min(clampRange.max, value));
  }

  return value;
}

/** Clear slew state for a removed edge */
export function clearEdgeSlewState(edgeId: string): void {
  slewState.delete(edgeId);
}
