import type { NodeDefinition } from '../../types/nodes';

export const ExpressionOutNode: NodeDefinition = {
  type: 'ExpressionOut',
  category: 'visual',
  displayName: 'Expression Output',
  description: 'Generative field renderer driven by audio/CV',
  params: {
    resolution: { type: 'enum', default: 'medium', options: ['low', 'medium', 'high'] },
    speed:      { type: 'number', default: 0.5,  min: 0, max: 1, step: 0.01 },
    complexity: { type: 'number', default: 0.5,  min: 0, max: 1, step: 0.01 },
    decay:      { type: 'number', default: 0.97, min: 0.8, max: 0.999, step: 0.001 },
  },
  inputs: [
    { id: 'in_energy',   name: 'Energy',    kind: 'control.scalar' },
    { id: 'in_speed',    name: 'Speed',     kind: 'control.scalar' },
    { id: 'in_color',    name: 'Color',     kind: 'control.scalar' },
    { id: 'in_density',  name: 'Density',   kind: 'control.scalar' },
    { id: 'in_coherence',name: 'Coherence', kind: 'control.scalar' },
  ],
  outputs: [
    { id: 'out_texture', name: 'Texture', kind: 'gl.texture' },
  ],
  ui: { width: 180, color: '#4a9eff' },
};
