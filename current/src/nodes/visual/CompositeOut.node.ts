import type { NodeDefinition } from '../../types/nodes';

export const CompositeOutNode: NodeDefinition = {
  type: 'CompositeOut',
  category: 'visual',
  displayName: 'Composite Output',
  description: 'Particle-based circular waveform oscilloscope with optional webcam overlay.',
  params: {
    energy:       { type: 'number', default: 0.5,  min: 0,   max: 1,     step: 0.01  },
    color:        { type: 'number', default: 0.3,  min: 0,   max: 1,     step: 0.01  },
    decay:        { type: 'number', default: 0.88, min: 0.5, max: 0.999, step: 0.001 },
    particleSize: { type: 'number', default: 0.5,  min: 0,   max: 1,     step: 0.01  },
    webcamBlend:  { type: 'number', default: 0,    min: 0,   max: 1,     step: 0.01,
                    label: '0=off / 1=screen overlay'                                 },
  },
  inputs: [
    { id: 'in_expression',   name: 'Expression',   kind: 'gl.texture', optional: true },
    { id: 'in_energy',       name: 'Energy',       kind: 'control.scalar', optional: true },
    { id: 'in_color',        name: 'Color',        kind: 'control.scalar', optional: true },
    { id: 'in_decay',        name: 'Decay',        kind: 'control.scalar', optional: true },
    { id: 'in_webcam_blend', name: 'Webcam Mix',   kind: 'control.scalar', optional: true },
  ],
  outputs: [],
  ui: { width: 190, color: '#6bcf7f' },
};
