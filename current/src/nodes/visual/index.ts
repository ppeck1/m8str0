import { ExpressionOutNode }   from './ExpressionOut.node';
import { WaveformOutNode }     from './WaveformOut.node';
import { KaleidoscopeOutNode } from './KaleidoscopeOut.node';
import { CompositeOutNode }    from './CompositeOut.node';
import { ColorFieldNode }      from './ColorField.node';
import type { NodeDefinition } from '../../types/nodes';

export const visualNodes: NodeDefinition[] = [
  ExpressionOutNode,
  WaveformOutNode,
  KaleidoscopeOutNode,
  CompositeOutNode,
  ColorFieldNode,
];
