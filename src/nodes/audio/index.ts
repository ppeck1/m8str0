import { OscillatorNode }   from './Oscillator.node';
import { FilterNode }       from './Filter.node';
import { GainNode }         from './Gain.node';
import { EnvelopeNode }     from './Envelope.node';
import { ReverbNode }       from './Reverb.node';
import { DelayNode }        from './Delay.node';
import { PhysicsLayerNode } from './PhysicsLayer.node';
import type { NodeDefinition } from '../../types/nodes';

export const audioNodes: NodeDefinition[] = [
  OscillatorNode,
  FilterNode,
  GainNode,
  EnvelopeNode,
  ReverbNode,
  DelayNode,
  PhysicsLayerNode,
];
