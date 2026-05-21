import type { NodeDefinition } from '../../types/nodes';

export const ColorFieldNode: NodeDefinition = {
  type: 'ColorField',
  category: 'visual',
  displayName: 'Color Field',
  description: 'Generates a color from HSL components',
  params: {
    hue:        { type: 'number', default: 0.6, min: 0, max: 1, step: 0.001 },
    saturation: { type: 'number', default: 0.8, min: 0, max: 1, step: 0.01  },
    lightness:  { type: 'number', default: 0.5, min: 0, max: 1, step: 0.01  },
  },
  inputs: [
    { id: 'in_hue', name: 'Hue',        kind: 'control.scalar', optional: true },
    { id: 'in_sat', name: 'Saturation', kind: 'control.scalar', optional: true },
    { id: 'in_lit', name: 'Lightness',  kind: 'control.scalar', optional: true },
  ],
  outputs: [
    { id: 'out_color', name: 'Color', kind: 'color' },
  ],
  ui: { width: 160, color: '#e8aa42' },
};
