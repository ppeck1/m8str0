import type { NodeDefinition } from '../../types/nodes';

export const SequencerNode: NodeDefinition = {
  type: 'Sequencer',
  category: 'control',
  displayName: 'Sequencer',
  description: 'Step sequencer outputting CV values (pitch in Hz when wired to Oscillator in_freq)',
  params: {
    steps:  { type: 'number', default: 8,   min: 1, max: 32, step: 1,    label: 'Steps' },
    length: { type: 'number', default: 8,   min: 1, max: 32, step: 1,    label: 'Active Steps' },
    rate:   { type: 'number', default: 2,   min: 0.25, max: 16, step: 0.25, label: 'Rate', unit: '/beat' },
    gateLength: { type: 'number', default: 0.72, min: 0.05, max: 0.95, step: 0.05, label: 'Gate' },
    mode:   { type: 'enum',   default: 'forward', options: ['forward', 'reverse', 'pingpong', 'random'] },
  },
  inputs: [
    { id: 'in_clock',  name: 'Clock', kind: 'control.event' },
    { id: 'in_reset',  name: 'Reset', kind: 'control.event' },
  ],
  outputs: [
    { id: 'out_value', name: 'CV Out',  kind: 'control.scalar' },
    { id: 'out_gate',  name: 'Gate',    kind: 'control.event'  },
    { id: 'out_step',  name: 'Step #',  kind: 'control.scalar' },
  ],
  ui: { width: 200, color: '#4a9eff' },
};
