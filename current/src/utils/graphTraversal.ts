// ============================================================================
// GRAPHTRAVERSAL.TS — Topological sort + cycle detection
// ============================================================================

import type { PatchJSON } from '../types/patch';

/** Returns node IDs in topological order (sources first).
 *  Throws if a cycle is detected. */
export function topologicalSort(patch: PatchJSON): string[] {
  const nodeIds = Object.keys(patch.nodes);
  const inDegree: Record<string, number> = {};
  const adj:      Record<string, string[]> = {};

  for (const id of nodeIds) {
    inDegree[id] = 0;
    adj[id]      = [];
  }

  for (const edge of patch.edges) {
    if (!edge.enabled) continue;
    const { nodeId: from } = edge.from;
    const { nodeId: to   } = edge.to;
    if (inDegree[to] === undefined) inDegree[to] = 0;
    if (adj[from] === undefined) adj[from] = [];
    adj[from].push(to);
    inDegree[to] = (inDegree[to] ?? 0) + 1;
  }

  const queue  = nodeIds.filter((id) => inDegree[id] === 0);
  const result: string[] = [];

  while (queue.length > 0) {
    const id = queue.shift()!;
    result.push(id);
    for (const next of (adj[id] ?? [])) {
      inDegree[next]--;
      if (inDegree[next] === 0) queue.push(next);
    }
  }

  if (result.length !== nodeIds.length) {
    throw new Error('Cycle detected in patch graph');
  }

  return result;
}

/** Returns true if adding an edge from→to would create a cycle */
export function wouldCreateCycle(
  patch: PatchJSON,
  fromNodeId: string,
  toNodeId:   string
): boolean {
  // DFS from toNodeId; if we can reach fromNodeId, adding this edge creates a cycle
  const visited = new Set<string>();
  const stack   = [toNodeId];

  while (stack.length > 0) {
    const curr = stack.pop()!;
    if (curr === fromNodeId) return true;
    if (visited.has(curr)) continue;
    visited.add(curr);

    for (const edge of patch.edges) {
      if (!edge.enabled) continue;
      if (edge.from.nodeId === curr) stack.push(edge.to.nodeId);
    }
  }

  return false;
}
