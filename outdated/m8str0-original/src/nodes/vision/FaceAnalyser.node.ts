// ============================================================================
// FACEANALYSER.NODE.TS — Biometric CV outputs from webcam face tracking
//
// Privacy: WASM only fetched when this node is first instantiated.
// No biometric data ever leaves the browser.
// ============================================================================

import type { NodeDefinition } from '../../types/nodes';

export const FaceAnalyserNode: NodeDefinition = {
  type: 'FaceAnalyser',
  category: 'vision',
  displayName: 'Face Analyser',
  description: 'MediaPipe face tracking → biometric CV outputs (opt-in, browser-only)',
  params: {
    sensitivity: {
      type:    'number',
      label:   'Sensitivity',
      default: 1.0,
      min:     0.1,
      max:     3.0,
      step:    0.05,
      unit:    '×',
    },
    smoothing: {
      type:    'number',
      label:   'Smoothing',
      default: 0.15,
      min:     0.01,
      max:     0.99,
      step:    0.01,
    },
  },
  inputs: [
    { id: 'in_frame', name: 'Frame', kind: 'video.frame' },
  ],
  outputs: [
    { id: 'out_smile',     name: 'Smile',     kind: 'control.scalar' },
    { id: 'out_brow',      name: 'Brow',      kind: 'control.scalar' },
    { id: 'out_gaze_x',   name: 'Gaze X',    kind: 'control.scalar' },
    { id: 'out_gaze_y',   name: 'Gaze Y',    kind: 'control.scalar' },
    { id: 'out_proximity', name: 'Proximity', kind: 'control.scalar' },
  ],
  ui: { width: 180, color: '#e879f9' },
};
