import type { NodeDefinition } from '../../types/nodes';

export const ClockNode: NodeDefinition = {
  type: 'Clock',
  category: 'input',
  displayName: 'Clock',
  description: 'Generates phase and tempo signals synced to the transport',
  params: {
    bpm: {
      type: 'number',
      default: 96,
      min: 20,
      max: 300,
      step: 1,
      unit: 'BPM',
    },
    beatsPerBar: {
      type: 'number',
      default: 4,
      min: 1,
      max: 12,
      step: 1,
      label: 'Beats / bar',
    },
    running: {
      type: 'boolean',
      default: true,
    },
  },
  inputs: [],
  outputs: [
    { id: 'out_phase', name: 'Phase', kind: 'control.scalar' },
    { id: 'out_beat',  name: 'Beat',  kind: 'control.event'  },
    { id: 'out_bar',   name: 'Bar',   kind: 'control.event'  },
  ],
  ui: { width: 160, color: '#ffd93d' },
};
