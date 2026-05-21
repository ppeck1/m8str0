import type { NodeDefinition } from '../../types/nodes';

export const MathNodeDef: NodeDefinition = {
  type: 'Math',
  category: 'control',
  displayName: 'Math',
  description: 'Mathematical operations on scalar CV values',
  params: {
    operation: {
      type: 'enum',
      default: 'multiply',
      options: ['add', 'subtract', 'multiply', 'divide', 'min', 'max', 'pow', 'abs', 'clamp'],
    },
    operandB: { type: 'number', default: 1.0, min: -10, max: 10, step: 0.01 },
  },
  inputs: [
    { id: 'in_a', name: 'A', kind: 'control.scalar' },
    { id: 'in_b', name: 'B', kind: 'control.scalar', optional: true },
  ],
  outputs: [
    { id: 'out_result', name: 'Result', kind: 'control.scalar' },
  ],
  ui: { width: 140, color: '#4a9eff' },
};
