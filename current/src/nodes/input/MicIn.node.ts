import type { NodeDefinition } from '../../types/nodes';

export const MicInNode: NodeDefinition = {
  type: 'MicIn',
  category: 'input',
  displayName: 'Mic Input',
  description: 'Captures live microphone audio',
  params: {
    gain: {
      type: 'number',
      default: 1.0,
      min: 0,
      max: 4,
      step: 0.01,
    },
  },
  inputs: [],
  outputs: [
    { id: 'out_signal', name: 'Audio', kind: 'audio.signal' },
  ],
  ui: { width: 160, color: '#ff6b6b' },
};
