import type { NodeDefinition } from '../../types/nodes';

export const EnvelopeNode: NodeDefinition = {
  type: 'Envelope',
  category: 'audio',
  displayName: 'Envelope',
  description: 'ADSR envelope generator',
  params: {
    attack:  { type: 'number', default: 0.01,  min: 0.001, max: 10, step: 0.001, unit: 's' },
    decay:   { type: 'number', default: 0.1,   min: 0.001, max: 10, step: 0.001, unit: 's' },
    sustain: { type: 'number', default: 0.7,   min: 0,     max: 1,  step: 0.01               },
    release: { type: 'number', default: 0.3,   min: 0.001, max: 10, step: 0.001, unit: 's' },
  },
  inputs: [
    { id: 'in_gate',    name: 'Gate',    kind: 'control.event'  },
    { id: 'in_trigger', name: 'Trigger', kind: 'control.event'  },
  ],
  outputs: [
    { id: 'out_env',    name: 'Envelope', kind: 'control.scalar' },
    { id: 'out_signal', name: 'EG CV',    kind: 'control.scalar' },
  ],
  ui: { width: 160, color: '#ff8e53' },
};
