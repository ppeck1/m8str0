import type { NodeDefinition } from '../../types/nodes';

export const ReverbNode: NodeDefinition = {
  type: 'Reverb',
  category: 'audio',
  displayName: 'Reverb',
  description: 'Convolution reverb with programmatic IR',
  params: {
    roomSize: { type: 'number', default: 0.5, min: 0.01, max: 1.0, step: 0.01 },
    decay:    { type: 'number', default: 2.0, min: 0.1,  max: 10,  step: 0.1, unit: 's' },
    mix:      { type: 'number', default: 0.3, min: 0,    max: 1,   step: 0.01 },
    preDelay: { type: 'number', default: 0,   min: 0,    max: 200, step: 1,   unit: 'ms' },
  },
  inputs: [
    { id: 'in_signal', name: 'Audio In', kind: 'audio.signal' },
    { id: 'in_mix',    name: 'Mix',      kind: 'audio.param'  },
  ],
  outputs: [
    { id: 'out_signal', name: 'Audio Out', kind: 'audio.signal' },
  ],
  ui: { width: 160, color: '#ff8e53' },
};
