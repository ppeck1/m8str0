import { MathNodeDef }    from './Math.node';
import { SlewNode }       from './Slew.node';
import { SequencerNode }  from './Sequencer.node';
import { QuantizeNode }   from './Quantize.node';
import type { NodeDefinition } from '../../types/nodes';

export const controlNodes: NodeDefinition[] = [
  MathNodeDef,
  SlewNode,
  SequencerNode,
  QuantizeNode,
];
