// ============================================================================
// PATCH.TS — Core patch data model types
// ============================================================================

import type { CompositionAttachment } from './composition';

export type ParamValue = number | string | boolean;

export type PortKind =
  | 'control.scalar'
  | 'control.event'
  | 'audio.signal'
  | 'audio.param'
  | 'audio.analyser'
  | 'video.frame'
  | 'gl.texture'
  | 'gl.fbo'
  | 'color'
  | 'midi';

export interface Port {
  id: string;
  name: string;
  kind: PortKind;
}

export interface NodeInstance {
  id: string;
  type: string;                       // references NodeDefinition.type in registry
  label?: string;                     // user-editable override
  params: Record<string, ParamValue>; // current param values
  ui: {
    x: number;
    y: number;
    w?: number;
    h?: number;
    collapsed: boolean;
  };
  dockPin?: string;                   // dock panel id if pinned
}

export interface Edge {
  id: string;
  from: { nodeId: string; portId: string };
  to:   { nodeId: string; portId: string };
  enabled: boolean;
  gain: number;                       // default 1.0
  polarity: 1 | -1;                  // default 1; Governor may flip to -1
  slewMs: number;                     // default 100
  clamp?: { min: number; max: number };
  tags: string[];                     // e.g. ["feedbackCandidate"]
}

export interface Segment {
  id: string;
  startBeat: number;
  lengthBeats: number;
  label?: string;
  color?: string;
}

export interface TransportConfig {
  bpm: number;                        // 20–300, default 96
  loopBeats: number;                  // default 32 (≈20s @ 96bpm)
  maxBeats: number;                   // hard cap = floor(600 * bpm / 60)
  timeSignature: [number, number];    // default [4, 4]
  segments: Segment[];
  quantize: '1/1' | '1/2' | '1/4' | '1/8' | '1/16' | 'free';
}

export interface DockPanel {
  id: string;
  source: { nodeId: string; portId: string };
  kind: 'canvas' | 'meter' | 'scope' | 'video' | 'waveform' | 'expression' | 'kaleidoscope' | 'composite';
  grid: { x: number; y: number; w: number; h: number };
  options?: {
    blendMode?: string;
    opacity?: number;
    paletteId?: string;
    overlayWaveform?: boolean;
  };
}

export interface DockLayout {
  panels: DockPanel[];
}

export interface ThemeVars {
  '--bg': string;
  '--surface': string;
  '--surface-2': string;
  '--accent-1': string;
  '--accent-2': string;
  '--node-audio': string;
  '--node-control': string;
  '--node-visual': string;
  '--node-input': string;
  '--text': string;
  '--text-dim': string;
  '--border': string;
  '--warn': string;
  '--critical': string;
}

export interface OutputPalette {
  mode: 'single' | 'gradient';
  colorA: string;
  colorB?: string;
}

export interface PatchJSON {
  version: '1.0' | '1.1';
  id: string;                         // uuid, never changes
  name: string;
  createdAt: string;                  // ISO 8601
  modifiedAt: string;
  transport: TransportConfig;
  nodes: Record<string, NodeInstance>;
  edges: Edge[];
  dock: DockLayout;
  theme: ThemeVars;
  palettes: Record<string, OutputPalette>;
  composition?: CompositionAttachment;
}
