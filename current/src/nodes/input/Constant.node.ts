import type { NodeDefinition } from '../../types/nodes';

export const ConstantNode: NodeDefinition = {
  type: 'Constant',
  category: 'input',
  displayName: 'Constant',
  description: 'Outputs a fixed scalar value',
  params: {
    value: {
      type: 'number',
      default: 0.5,
      min: 0,
      max: 1,
      step: 0.01,
    },
  },
  inputs: [],
  outputs: [
    { id: 'out_value', name: 'Value', kind: 'control.scalar' },
  ],
  ui: { width: 140, color: '#8a8a9a' },
};
