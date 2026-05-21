import type { NodeDefinition } from '../../types/nodes';

export const QuantizeNode: NodeDefinition = {
  type: 'Quantize',
  category: 'control',
  displayName: 'Quantize',
  description: 'Quantizes CV to a musical scale',
  params: {
    scale: {
      type: 'enum',
      default: 'chromatic',
      options: ['chromatic', 'major', 'minor', 'pentatonic', 'dorian', 'phrygian'],
    },
    root: {
      type: 'number',
      default: 0,
      min: 0,
      max: 11,
      step: 1,
      label: 'Root (0=C)',
    },
    octaves: { type: 'number', default: 2, min: 1, max: 5, step: 1 },
  },
  inputs: [
    { id: 'in_pitch', name: 'Pitch CV', kind: 'control.scalar' },
  ],
  outputs: [
    { id: 'out_pitch', name: 'Quantized', kind: 'control.scalar' },
    { id: 'out_freq',  name: 'Frequency', kind: 'audio.param'   },
  ],
  ui: { width: 160, color: '#4a9eff' },
};
