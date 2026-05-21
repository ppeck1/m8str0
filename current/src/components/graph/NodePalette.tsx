// ============================================================================
// NODEPALETTE.TSX — Drag-to-add node sidebar
// ============================================================================

import { useState, type DragEvent } from 'react';
import { NODE_CATEGORIES, getNodeDefinition } from '../../nodes/registry';

const CATEGORY_LABELS: Record<string, string> = {
  input:   '◈ Inputs',
  audio:   '♫ Audio',
  control: '⟳ Control',
  visual:  '◉ Visual',
  meta:    '✎ Meta',
  vision:  '◑ Vision',
};

export function NodePalette() {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    input: true, audio: true, control: false, visual: false, meta: false, vision: false,
  });
  const [search, setSearch] = useState('');

  const handleDragStart = (event: DragEvent<HTMLDivElement>, nodeType: string) => {
    event.dataTransfer.setData('application/m8node', nodeType);
    event.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <div
      style={{
        width:      220,
        background: 'var(--surface)',
        borderRight: '1px solid var(--border)',
        display:    'flex',
        flexDirection: 'column',
        overflow:   'hidden',
        flexShrink: 0,
      }}
    >
      {/* Search */}
      <div style={{ padding: '10px 8px', borderBottom: '1px solid var(--border)' }}>
        <input
          type="text"
          placeholder="Search nodes…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{
            width:        '100%',
            background:   'var(--surface-2)',
            border:       '1px solid var(--border)',
            borderRadius: 4,
            color:        'var(--text)',
            padding:      '5px 8px',
            fontSize:     12,
            boxSizing:    'border-box',
          }}
        />
      </div>

      {/* Category list */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '4px 0' }}>
        {Object.entries(NODE_CATEGORIES).map(([cat, types]) => {
          const filtered = search
            ? types.filter((t) => t.toLowerCase().includes(search.toLowerCase()))
            : types;
          if (filtered.length === 0) return null;

          return (
            <div key={cat}>
              {/* Category header */}
              <button
                onClick={() => setExpanded((e) => ({ ...e, [cat]: !e[cat] }))}
                style={{
                  width:       '100%',
                  background:  'none',
                  border:      'none',
                  borderBottom: '1px solid var(--border)',
                  color:       'var(--text-dim)',
                  fontSize:    11,
                  fontWeight:  600,
                  textAlign:   'left',
                  padding:     '6px 10px',
                  cursor:      'pointer',
                  display:     'flex',
                  justifyContent: 'space-between',
                  letterSpacing: '0.05em',
                  textTransform: 'uppercase',
                }}
              >
                <span>{CATEGORY_LABELS[cat] ?? cat}</span>
                <span>{expanded[cat] ? '▾' : '▸'}</span>
              </button>

              {/* Node items */}
              {(expanded[cat] || search) && filtered.map((type) => {
                const def = getNodeDefinition(type);
                if (!def) return null;

                return (
                  <div
                    key={type}
                    draggable
                    onDragStart={(e) => handleDragStart(e, type)}
                    title={def.description}
                    style={{
                      display:      'flex',
                      alignItems:   'center',
                      gap:          8,
                      padding:      '5px 12px',
                      cursor:       'grab',
                      userSelect:   'none',
                      transition:   'background 0.1s',
                    }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLDivElement).style.background = 'var(--surface-2)'; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.background = 'transparent'; }}
                  >
                    {/* Color pip */}
                    <span
                      style={{
                        display:      'inline-block',
                        width:        8,
                        height:       8,
                        borderRadius: 2,
                        background:   def.ui?.color ?? '#888',
                        flexShrink:   0,
                      }}
                    />
                    <span style={{ fontSize: 12, color: 'var(--text)' }}>{def.displayName}</span>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
