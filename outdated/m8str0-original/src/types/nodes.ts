// ============================================================================
// NODES.TS — Node definition types (pure data, no logic)
// ============================================================================

import type { PortKind } from './patch';

export interface ParamDef {
  type: 'number' | 'string' | 'boolean' | 'enum';
  default: number | string | boolean;
  min?: number;
  max?: number;
  step?: number;
  options?: string[];
  unit?: string;
  label?: string;
}

export interface PortDef {
  id: string;
  name: string;
  kind: PortKind;
  optional?: boolean;
}

export interface NodeUIHints {
  width?: number;
  height?: number;
  color?: string;       // accent color for node header
}

export interface NodeDefinition {
  type: string;
  category: 'input' | 'audio' | 'control' | 'visual' | 'meta' | 'vision';
  displayName: string;
  description: string;
  params: Record<string, ParamDef>;
  inputs: PortDef[];
  outputs: PortDef[];
  ui?: NodeUIHints;
}
