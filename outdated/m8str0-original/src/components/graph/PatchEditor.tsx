// ============================================================================
// PATCHEDITOR.TSX — React Flow canvas, all graph logic
// ============================================================================

import React, { useCallback, useMemo } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  type Node,
  type Edge as RFEdge,
  type Connection,
  type NodeChange,
  type EdgeChange,
  type NodeTypes,
  type EdgeTypes,
  BackgroundVariant,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { usePatchStore } from '../../store/patch.store';
import { BaseNode }       from './nodes/BaseNode';
import { SequencerNode }  from './nodes/SequencerNode';
import { ControlEdge }   from './edges/ControlEdge';
import { AudioEdge }     from './edges/AudioEdge';
import { DEFAULT_SEQUENCER_STEPS } from '../../utils/noteUtils';
import { getNodeDefinition } from '../../nodes/registry';
import { checkPortCompatibility } from '../../utils/portValidator';
import { wouldCreateCycle } from '../../utils/graphTraversal';
import { v4 as uuidv4 } from 'uuid';
import type { Edge, NodeInstance } from '../../types/patch';

// ── Custom node & edge type maps ─────────────────────────────────────────────
const nodeTypes: NodeTypes = {
  m8node:     BaseNode     as never,
  sequencer:  SequencerNode as never,
};

const edgeTypes: EdgeTypes = {
  control: ControlEdge,
  audio:   AudioEdge,
};

// ── Helpers: PatchJSON ↔ ReactFlow format ─────────────────────────────────

/** Nodes that have a dedicated custom renderer */
const CUSTOM_NODE_TYPES: Record<string, string> = {
  Sequencer: 'sequencer',
};

function patchNodesToRF(nodes: Record<string, NodeInstance>): Node[] {
  return Object.values(nodes).map((n) => ({
    id:         n.id,
    type:       CUSTOM_NODE_TYPES[n.type] ?? 'm8node',
    position:   { x: n.ui.x, y: n.ui.y },
    data:       n as unknown as Record<string, unknown>,
    draggable:  true,
    selectable: true,
  }));
}

function patchEdgesToRF(edges: Edge[]): RFEdge[] {
  return edges.map((e) => {
    // Determine edge type from source port kind
    const isAudio = e.from.portId.includes('signal') || e.from.portId.includes('out_signal');
    return {
      id:     e.id,
      source: e.from.nodeId,
      sourceHandle: e.from.portId,
      target: e.to.nodeId,
      targetHandle: e.to.portId,
      type:   isAudio ? 'audio' : 'control',
      data:   e as unknown as Record<string, unknown>,
      animated: false,
      deletable: true,
    };
  });
}

// ── PatchEditor component ─────────────────────────────────────────────────────

export function PatchEditor() {
  const patch      = usePatchStore((s) => s.patch);
  const addNode    = usePatchStore((s) => s.addNode);
  const removeNode = usePatchStore((s) => s.removeNode);
  const moveNode   = usePatchStore((s) => s.moveNode);
  const addEdgeAction = usePatchStore((s) => s.addEdge);
  const removeEdge = usePatchStore((s) => s.removeEdge);

  const rfNodes = useMemo(() => patchNodesToRF(patch.nodes), [patch.nodes]);
  const rfEdges = useMemo(() => patchEdgesToRF(patch.edges), [patch.edges]);

  // ── Node changes (drag/select/remove) ─────────────────────────────────────
  const onNodesChange = useCallback((changes: NodeChange<Node>[]) => {
    for (const change of changes) {
      if (change.type === 'position' && change.position) {
        moveNode(change.id, change.position.x, change.position.y);
      }
      if (change.type === 'remove') {
        removeNode(change.id);
      }
    }
    // We don't need to call applyNodeChanges — patch store is source of truth
    void applyNodeChanges; // suppress lint
  }, [moveNode, removeNode]);

  // ── Edge changes (remove) ────────────────────────────────────────────────
  const onEdgesChange = useCallback((changes: EdgeChange<RFEdge>[]) => {
    for (const change of changes) {
      if (change.type === 'remove') {
        removeEdge(change.id);
      }
    }
    void applyEdgeChanges; // suppress lint
  }, [removeEdge]);

  // ── New connection ────────────────────────────────────────────────────────
  const onConnect = useCallback((connection: Connection) => {
    if (!connection.source || !connection.target || !connection.sourceHandle || !connection.targetHandle) return;

    // Get port kinds for validation
    const fromDef = getNodeDefinition(patch.nodes[connection.source]?.type ?? '');
    const toDef   = getNodeDefinition(patch.nodes[connection.target]?.type ?? '');
    if (!fromDef || !toDef) return;

    const fromPort = fromDef.outputs.find((p) => p.id === connection.sourceHandle);
    const toPort   = toDef.inputs.find((p) => p.id === connection.targetHandle);
    if (!fromPort || !toPort) return;

    // Port compatibility check
    const compatError = checkPortCompatibility(fromPort.kind, toPort.kind);
    if (compatError) {
      console.warn('Port compatibility error:', compatError.reason);
      return;
    }

    // Cycle check
    if (wouldCreateCycle(patch, connection.source, connection.target)) {
      console.warn('Connection would create a cycle — rejected');
      return;
    }

    const newEdge: Edge = {
      id:       uuidv4(),
      from:     { nodeId: connection.source, portId: connection.sourceHandle },
      to:       { nodeId: connection.target, portId: connection.targetHandle },
      enabled:  true,
      gain:     1.0,
      polarity: 1,
      slewMs:   100,
      tags:     [],
    };

    addEdgeAction(newEdge);
    void addEdge; // suppress lint
  }, [patch, addEdgeAction]);

  // ── Drop from palette ─────────────────────────────────────────────────────
  const onDrop = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const nodeType = event.dataTransfer.getData('application/m8node');
    if (!nodeType) return;

    const def = getNodeDefinition(nodeType);
    if (!def) return;

    const bounds = (event.currentTarget as HTMLDivElement).getBoundingClientRect();
    const x      = event.clientX - bounds.left - (def.ui?.width ?? 160) / 2;
    const y      = event.clientY - bounds.top - 40;

    const params: Record<string, import('../../types/patch').ParamValue> = {};
    for (const [key, pd] of Object.entries(def.params)) {
      params[key] = pd.default;
    }
    // Seed default step values for Sequencer nodes
    if (nodeType === 'Sequencer') {
      Object.assign(params, DEFAULT_SEQUENCER_STEPS);
    }

    const newNode: NodeInstance = {
      id:     uuidv4(),
      type:   nodeType,
      params,
      ui:     { x, y, collapsed: false, w: def.ui?.width },
    };

    addNode(newNode);
  }, [addNode]);

  const onDragOver = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  }, []);

  return (
    <div style={{ width: '100%', height: '100%' }} onDrop={onDrop} onDragOver={onDragOver}>
      <ReactFlow
        nodes={rfNodes}
        edges={rfEdges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        fitView
        snapToGrid
        snapGrid={[10, 10]}
        deleteKeyCode="Delete"
        style={{ background: 'var(--bg)' }}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="var(--border)" />
        <Controls style={{ background: 'var(--surface)', border: '1px solid var(--border)' }} />
        <MiniMap
          nodeColor={(n) => {
            const def = getNodeDefinition((n.data as unknown as NodeInstance)?.type ?? '');
            return def?.ui?.color ?? '#666';
          }}
          style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
        />
      </ReactFlow>
    </div>
  );
}
