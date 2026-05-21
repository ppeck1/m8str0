import type { NodeDefinition } from '../../types/nodes';

export const FilterNode: NodeDefinition = {
  type: 'Filter',
  category: 'audio',
  displayName: 'Filter',
  description: 'Audio filter (lowpass, highpass, bandpass, notch)',
  params: {
    filterType: {
      type: 'enum',
      default: 'lowpass',
      options: ['lowpass', 'highpass', 'bandpass', 'notch', 'allpass'],
    },
    frequency: {
      type: 'number',
      default: 1000,
      min: 20,
      max: 20000,
      step: 1,
      unit: 'Hz',
    },
    Q: {
      type: 'number',
      default: 1,
      min: 0.001,
      max: 100,
      step: 0.1,
    },
  },
  inputs: [
    { id: 'in_signal', name: 'Audio In',  kind: 'audio.signal' },
    { id: 'in_cutoff', name: 'Cutoff',    kind: 'audio.param'  },
    { id: 'in_q',      name: 'Q',         kind: 'audio.param'  },
  ],
  outputs: [
    { id: 'out_signal', name: 'Audio Out', kind: 'audio.signal' },
  ],
  ui: { width: 160, color: '#ff8e53' },
};
