import type { NodeDefinition } from '../../types/nodes';

export const DelayNode: NodeDefinition = {
  type: 'Delay',
  category: 'audio',
  displayName: 'Delay',
  description: 'Tempo-synced delay with feedback',
  params: {
    time:     { type: 'number', default: 0.25, min: 0.001, max: 2, step: 0.001, unit: 's' },
    feedback: { type: 'number', default: 0.3,  min: 0,     max: 0.99, step: 0.01         },
    mix:      { type: 'number', default: 0.3,  min: 0,     max: 1, step: 0.01             },
  },
  inputs: [
    { id: 'in_signal',   name: 'Audio In', kind: 'audio.signal' },
    { id: 'in_time',     name: 'Time',     kind: 'audio.param'  },
    { id: 'in_feedback', name: 'Feedback', kind: 'audio.param'  },
  ],
  outputs: [
    { id: 'out_signal', name: 'Audio Out', kind: 'audio.signal' },
  ],
  ui: { width: 160, color: '#ff8e53' },
};
