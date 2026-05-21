import type { NodeDefinition } from '../../types/nodes';

export const GainNode: NodeDefinition = {
  type: 'Gain',
  category: 'audio',
  displayName: 'Gain',
  description: 'Voltage-controlled amplifier',
  params: {
    gain: {
      type: 'number',
      default: 0.5,
      min: 0,
      max: 2,
      step: 0.01,
    },
  },
  inputs: [
    { id: 'in_signal', name: 'Audio In', kind: 'audio.signal' },
    { id: 'in_gain',   name: 'Gain CV',  kind: 'audio.param'  },
  ],
  outputs: [
    { id: 'out_signal', name: 'Audio Out', kind: 'audio.signal' },
  ],
  ui: { width: 140, color: '#ff8e53' },
};
