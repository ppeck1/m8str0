// ============================================================================
// BASENODE.TSX — Shared chrome for all node types (header, ports, params)
// ============================================================================

import { memo, useState, useCallback, type MouseEvent } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { usePatchStore } from '../../../store/patch.store';
import { getNodeDefinition } from '../../../nodes/registry';
import type { NodeInstance } from '../../../types/patch';

// ReactFlow 12 requires Node.data: Record<string,unknown>; we cast at the boundary.
type M8NodeData = NodeInstance & { selected?: boolean };

const PORT_COLORS: Record<string, string> = {
  'control.scalar': '#4a9eff',
  'control.event':  '#ffd93d',
  'audio.signal':   '#ff8e53',
  'audio.param':    '#ffaa80',
  'audio.analyser': '#b794f6',
  'video.frame':    '#ff6b6b',
  'gl.texture':     '#6bcf7f',
  'gl.fbo':         '#3fa7c7',
  'color':          '#e8aa42',
  'midi':           '#ff9fdf',
};

interface HandleRowProps {
  portId:   string;
  name:     string;
  kind:     string;
  side:     'input' | 'output';
}

const HandleRow = memo(({ portId, name, kind, side }: HandleRowProps) => {
  const color = PORT_COLORS[kind] ?? '#888';
  const isInput = side === 'input';

  return (
    <div className={`node-port ${isInput ? 'port-input' : 'port-output'}`}>
      {isInput && (
        <Handle
          type="target"
          position={Position.Left}
          id={portId}
          style={{ background: color, width: 10, height: 10, borderRadius: 2 }}
        />
      )}
      <span className="port-name" style={{ color: 'var(--text-dim)', fontSize: 11 }}>
        {name}
      </span>
      {!isInput && (
        <Handle
          type="source"
          position={Position.Right}
          id={portId}
          style={{ background: color, width: 10, height: 10, borderRadius: 2 }}
        />
      )}
    </div>
  );
});
HandleRow.displayName = 'HandleRow';

export const BaseNode = memo(({ data: rawData, selected }: NodeProps) => {
  const data = rawData as unknown as M8NodeData;
  const def = getNodeDefinition(data.type);
  const setParam      = usePatchStore((s) => s.setParam);
  const collapseNode  = usePatchStore((s) => s.collapseNode);
  const removeNode    = usePatchStore((s) => s.removeNode);
  const [localEditing, setLocalEditing] = useState(false);

  const handleDelete = useCallback((e: MouseEvent) => {
    e.stopPropagation();  // don't bubble to ReactFlow (prevents spurious selection)
    removeNode(data.id);
  }, [removeNode, data.id]);

  if (!def) return null;

  const headerColor = def.ui?.color ?? '#666';
  const collapsed   = data.ui.collapsed;
  const label       = data.label ?? def.displayName;

  return (
    <div
      className="m8-node"
      style={{
        width:        def.ui?.width ?? 160,
        background:   'var(--surface)',
        border:       `1px solid ${selected ? headerColor : 'var(--border)'}`,
        borderRadius: 6,
        boxShadow:    selected ? `0 0 0 2px ${headerColor}44` : '0 2px 8px rgba(0,0,0,0.4)',
        overflow:     'hidden',
        minWidth:     120,
      }}
    >
      {/* Header */}
      <div
        className="node-header"
        style={{
          background:  headerColor,
          padding:     '4px 6px 4px 8px',
          display:     'flex',
          alignItems:  'center',
          gap:         2,
          cursor:      'default',
          userSelect:  'none',
        }}
      >
        <span style={{ fontSize: 12, fontWeight: 600, color: '#fff', letterSpacing: '0.02em', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {label}
        </span>
        {/* Collapse toggle */}
        <button
          onClick={() => collapseNode(data.id, !collapsed)}
          style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.75)', cursor: 'pointer', padding: '0 3px', fontSize: 11, lineHeight: 1, flexShrink: 0 }}
          title={collapsed ? 'Expand' : 'Collapse'}
          className="nodrag"
        >
          {collapsed ? '▸' : '▾'}
        </button>
        {/* Delete node */}
        <button
          onClick={handleDelete}
          style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.6)', cursor: 'pointer', padding: '0 3px', fontSize: 13, lineHeight: 1, flexShrink: 0 }}
          title="Remove node"
          className="nodrag"
          onMouseEnter={(e) => (e.currentTarget.style.color = '#fff')}
          onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.6)')}
        >
          ×
        </button>
      </div>

      {/* Ports + Params */}
      {!collapsed && (
        <div style={{ padding: '6px 0' }}>
          {/* Inputs */}
          {def.inputs.map((port) => (
            <HandleRow key={port.id} portId={port.id} name={port.name} kind={port.kind} side="input" />
          ))}

          {/* Params */}
          {Object.entries(def.params).length > 0 && (
            <div style={{ padding: '4px 10px', borderTop: '1px solid var(--border)', borderBottom: def.outputs.length > 0 ? '1px solid var(--border)' : 'none' }}>
              {Object.entries(def.params).map(([key, paramDef]) => {
                const val = data.params[key];
                if (paramDef.type === 'boolean') {
                  return (
                    <div key={key} className="param-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                      <label style={{ fontSize: 11, color: 'var(--text-dim)' }}>{paramDef.label ?? key}</label>
                      <input
                        type="checkbox"
                        checked={!!val}
                        onChange={(e) => setParam(data.id, key, e.target.checked)}
                        className="nodrag"
                      />
                    </div>
                  );
                }
                if (paramDef.type === 'enum') {
                  return (
                    <div key={key} className="param-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                      <label style={{ fontSize: 11, color: 'var(--text-dim)' }}>{paramDef.label ?? key}</label>
                      <select
                        value={val as string}
                        onChange={(e) => setParam(data.id, key, e.target.value)}
                        className="nodrag"
                        style={{ fontSize: 11, background: 'var(--surface-2)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: 3, padding: '1px 4px' }}
                      >
                        {paramDef.options?.map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    </div>
                  );
                }
                if (paramDef.type === 'number') {
                  return (
                    <div key={key} className="param-row" style={{ marginBottom: 4 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label style={{ fontSize: 11, color: 'var(--text-dim)' }}>
                          {paramDef.label ?? key}
                          {paramDef.unit && <span style={{ color: 'var(--text-dim)', opacity: 0.6 }}> {paramDef.unit}</span>}
                        </label>
                        <input
                          type="number"
                          value={val as number}
                          min={paramDef.min}
                          max={paramDef.max}
                          step={paramDef.step}
                          onChange={(e) => setParam(data.id, key, parseFloat(e.target.value))}
                          className="nodrag"
                          style={{ width: 58, fontSize: 11, background: 'var(--surface-2)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: 3, padding: '1px 4px', textAlign: 'right' }}
                          onFocus={() => setLocalEditing(true)}
                          onBlur={() => setLocalEditing(false)}
                        />
                      </div>
                      {paramDef.min !== undefined && paramDef.max !== undefined && (
                        <input
                          type="range"
                          value={val as number}
                          min={paramDef.min}
                          max={paramDef.max}
                          step={paramDef.step ?? 0.01}
                          onChange={(e) => setParam(data.id, key, parseFloat(e.target.value))}
                          className="nodrag"
                          style={{ width: '100%', marginTop: 2, accentColor: headerColor, height: 14 }}
                        />
                      )}
                    </div>
                  );
                }
                return null;
              })}
            </div>
          )}

          {/* Outputs */}
          {def.outputs.map((port) => (
            <HandleRow key={port.id} portId={port.id} name={port.name} kind={port.kind} side="output" />
          ))}
        </div>
      )}

      {/* Collapsed: show ports only */}
      {collapsed && (
        <div style={{ padding: '4px 0', display: 'flex', justifyContent: 'space-between' }}>
          <div>
            {def.inputs.map((port) => (
              <Handle
                key={port.id}
                type="target"
                position={Position.Left}
                id={port.id}
                style={{ background: PORT_COLORS[port.kind] ?? '#888', width: 8, height: 8, top: 'auto', position: 'relative', borderRadius: 2, margin: '2px 0' }}
              />
            ))}
          </div>
          <div>
            {def.outputs.map((port) => (
              <Handle
                key={port.id}
                type="source"
                position={Position.Right}
                id={port.id}
                style={{ background: PORT_COLORS[port.kind] ?? '#888', width: 8, height: 8, top: 'auto', position: 'relative', borderRadius: 2, margin: '2px 0' }}
              />
            ))}
          </div>
        </div>
      )}
      {/* suppress unused warning */}
      {localEditing && null}
    </div>
  );
});

BaseNode.displayName = 'BaseNode';
