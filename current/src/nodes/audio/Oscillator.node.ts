import type { NodeDefinition } from '../../types/nodes';

export const OscillatorNode: NodeDefinition = {
  type: 'Oscillator',
  category: 'audio',
  displayName: 'Oscillator',
  description: 'Audio tone generator',
  params: {
    frequency: {
      type: 'number',
      default: 440,
      min: 20,
      max: 8000,
      step: 1,
      unit: 'Hz',
    },
    shape: {
      type: 'enum',
      default: 'sine',
      options: ['sine', 'square', 'sawtooth', 'triangle'],
    },
    detune: {
      type: 'number',
      default: 0,
      min: -1200,
      max: 1200,
      step: 1,
      unit: 'cents',
    },
  },
  inputs: [
    { id: 'in_freq',   name: 'Frequency', kind: 'audio.param' },
    { id: 'in_detune', name: 'Detune',    kind: 'audio.param' },
  ],
  outputs: [
    { id: 'out_signal', name: 'Audio', kind: 'audio.signal' },
  ],
  ui: { width: 160, color: '#ff8e53' },
};
