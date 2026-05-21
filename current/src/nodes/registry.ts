// ============================================================================
// REGISTRY.TS — Aggregates all node categories
// ============================================================================

import type { NodeDefinition } from '../types/nodes';
import { inputNodes } from './input';
import { audioNodes } from './audio';
import { controlNodes } from './control';
import { visualNodes } from './visual';
import { metaNodes } from './meta';
import { visionNodes } from './vision';

// Flat registry: type → definition
const allNodes: NodeDefinition[] = [
  ...inputNodes,
  ...audioNodes,
  ...controlNodes,
  ...visualNodes,
  ...metaNodes,
  ...visionNodes,
];

export const NODE_REGISTRY: Record<string, NodeDefinition> = Object.fromEntries(
  allNodes.map((n) => [n.type, n])
);

export const NODE_CATEGORIES: Record<string, string[]> = {
  input:   inputNodes.map((n) => n.type),
  audio:   audioNodes.map((n) => n.type),
  control: controlNodes.map((n) => n.type),
  visual:  visualNodes.map((n) => n.type),
  meta:    metaNodes.map((n) => n.type),
  vision:  visionNodes.map((n) => n.type),
};

export function getNodeDefinition(type: string): NodeDefinition | null {
  return NODE_REGISTRY[type] ?? null;
}
