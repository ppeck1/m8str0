import type { NodeDefinition } from '../../types/nodes';

export const LFONode: NodeDefinition = {
  type: 'LFO',
  category: 'input',
  displayName: 'LFO',
  description: 'Low-frequency oscillator for modulation',
  params: {
    frequency: {
      type: 'number',
      default: 1,
      min: 0.01,
      max: 20,
      step: 0.01,
      unit: 'Hz',
    },
    shape: {
      type: 'enum',
      default: 'sine',
      options: ['sine', 'triangle', 'square', 'saw'],
    },
    phase: {
      type: 'number',
      default: 0,
      min: 0,
      max: 1,
      step: 0.01,
    },
    amplitude: {
      type: 'number',
      default: 1,
      min: 0,
      max: 2,
      step: 0.01,
    },
    offset: {
      type: 'number',
      default: 0,
      min: -1,
      max: 1,
      step: 0.01,
    },
  },
  inputs: [
    { id: 'in_reset', name: 'Reset', kind: 'control.event' },
  ],
  outputs: [
    { id: 'out_value', name: 'Value', kind: 'control.scalar' },
  ],
  ui: { width: 160, color: '#b794f6' },
};
