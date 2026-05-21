import type { NodeDefinition } from '../../types/nodes';

export const SlewNode: NodeDefinition = {
  type: 'Slew',
  category: 'control',
  displayName: 'Slew / EMA',
  description: 'Smooths value changes with exponential moving average',
  params: {
    timeMs: { type: 'number', default: 100, min: 1, max: 5000, step: 1, unit: 'ms' },
  },
  inputs: [
    { id: 'in_value', name: 'Input', kind: 'control.scalar' },
  ],
  outputs: [
    { id: 'out_value', name: 'Output', kind: 'control.scalar' },
  ],
  ui: { width: 140, color: '#6bcf7f' },
};
