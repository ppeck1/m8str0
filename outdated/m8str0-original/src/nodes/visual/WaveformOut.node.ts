import type { NodeDefinition } from '../../types/nodes';

export const WaveformOutNode: NodeDefinition = {
  type: 'WaveformOut',
  category: 'visual',
  displayName: 'Waveform Output',
  description: 'Audio oscilloscope. Up to 3 sources overlaid in different colours.',
  params: {
    lineWidth: { type: 'number', default: 2,   min: 0.5, max: 10,  step: 0.5              },
    gain:      { type: 'number', default: 1,   min: 0.1, max: 5,   step: 0.1              },
    fftSize:   { type: 'enum',   default: '2048', options: ['512', '1024', '2048', '4096'] },
    smoothing: { type: 'number', default: 0.8, min: 0,   max: 0.99, step: 0.01            },
    // Per-source colours (CSS hex or name)
    color_1:   { type: 'string', default: '#7c5cbf' },
    color_2:   { type: 'string', default: '#f59e0b' },
    color_3:   { type: 'string', default: '#22c55e' },
  },
  inputs: [
    { id: 'in_signal',   name: 'Signal 1', kind: 'audio.signal' },
    { id: 'in_signal_2', name: 'Signal 2', kind: 'audio.signal', optional: true },
    { id: 'in_signal_3', name: 'Signal 3', kind: 'audio.signal', optional: true },
  ],
  outputs: [],
  ui: { width: 170, color: '#6bcf7f' },
};
