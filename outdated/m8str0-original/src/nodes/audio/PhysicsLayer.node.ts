import type { NodeDefinition } from '../../types/nodes';

// Coupled oscillator from the M8str0 canon
// Implements: a'' + 2ζω a' + ω²a = Σⱼ γᵢⱼ aⱼ + Fᵢ(t)
export const PhysicsLayerNode: NodeDefinition = {
  type: 'PhysicsLayer',
  category: 'audio',
  displayName: 'Physics Layer',
  description: 'Coupled oscillator bank with governor (substrate engine)',
  params: {
    frequency: { type: 'number', default: 110, min: 20, max: 2000, step: 0.1, unit: 'Hz' },
    damping:   { type: 'number', default: 0.05, min: 0.001, max: 1.0, step: 0.001 },
    coupling:  { type: 'number', default: 0.4,  min: 0, max: 1, step: 0.01 },
    energyMax: { type: 'number', default: 1.0,  min: 0.1, max: 2, step: 0.01 },
    band: {
      type: 'enum',
      default: 'mid',
      options: ['low', 'mid', 'high'],
    },
  },
  inputs: [
    { id: 'in_force',    name: 'Force',    kind: 'audio.param'    },
    { id: 'in_coupling', name: 'Coupling', kind: 'control.scalar' },
    { id: 'in_signal',   name: 'Coupled',  kind: 'audio.signal',  optional: true },
  ],
  outputs: [
    { id: 'out_signal',  name: 'Audio',    kind: 'audio.signal'   },
    { id: 'out_energy',  name: 'Energy',   kind: 'control.scalar' },
    { id: 'out_phase',   name: 'Phase',    kind: 'control.scalar' },
  ],
  ui: { width: 180, color: '#e8aa42' },
};
