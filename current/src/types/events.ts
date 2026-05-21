// ============================================================================
// EVENTS.TS — Event log and branch snapshot types
// ============================================================================

import type { PatchJSON } from './patch';

export interface EventLogEntry {
  id: string;
  ts: number;               // AudioContext.currentTime (or Date.now() / 1000 if not running)
  wall: string;             // ISO 8601 for display
  action: string;           // e.g. "node.add", "edge.connect", "param.set"
  payload: Record<string, unknown>;
  patchHash: string;        // sha256 of patch at this moment (first 8 chars)
}

export interface BranchSnapshot {
  id: string;
  parentId: string | null;
  label: string;
  createdAt: string;
  patch: PatchJSON;         // full copy
  eventCount: number;
}

export interface ProposedPatch {
  id: string;
  prompt: string;           // what the user asked
  rationale: string;        // LLM's explanation
  diff: PatchDiff;
  status: 'pending' | 'applied' | 'rejected';
}

export interface PatchDiff {
  addNodes?: import('./patch').NodeInstance[];
  removeNodeIds?: string[];
  addEdges?: import('./patch').Edge[];
  removeEdgeIds?: string[];
  setParams?: Array<{ nodeId: string; key: string; value: import('./patch').ParamValue }>;
}
