import { ClockNode }   from './Clock.node';
import { LFONode }     from './LFO.node';
import { ConstantNode } from './Constant.node';
import { MicInNode }   from './MicIn.node';
import { WebcamInNode } from './WebcamIn.node';
import type { NodeDefinition } from '../../types/nodes';

export const inputNodes: NodeDefinition[] = [
  ClockNode,
  LFONode,
  ConstantNode,
  MicInNode,
  WebcamInNode,
];
