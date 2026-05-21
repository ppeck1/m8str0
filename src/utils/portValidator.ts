// ============================================================================
// PORTVALIDATOR.TS — Port kind connection compatibility rules
// ============================================================================

import type { PortKind } from '../types/patch';

// Valid target kinds for each source kind
const COMPAT: Record<PortKind, PortKind[]> = {
  'control.scalar': ['control.scalar', 'audio.param'],
  'control.event':  ['control.event'],
  'audio.signal':   ['audio.signal'],
  'audio.param':    [],  // audio.param is an input-only sink
  'audio.analyser': ['audio.analyser'],
  'video.frame':    ['video.frame', 'gl.texture'],
  'gl.texture':     ['gl.texture'],
  'gl.fbo':         ['gl.fbo'],
  'color':          ['color', 'control.scalar'],
  'midi':           ['midi'],
};

export function isCompatible(from: PortKind, to: PortKind): boolean {
  return COMPAT[from]?.includes(to) ?? false;
}

export function getValidTargetKinds(from: PortKind): PortKind[] {
  return COMPAT[from] ?? [];
}

export interface PortCompatError {
  from: PortKind;
  to:   PortKind;
  reason: string;
}

export function checkPortCompatibility(from: PortKind, to: PortKind): PortCompatError | null {
  if (isCompatible(from, to)) return null;
  return {
    from,
    to,
    reason: `Cannot connect ${from} → ${to}. ${from} can only drive: ${getValidTargetKinds(from).join(', ') || '(nothing)'}`,
  };
}
