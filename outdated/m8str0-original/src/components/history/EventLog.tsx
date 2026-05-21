// ============================================================================
// EVENTLOG.TSX — Scrollable timestamped event feed
// ============================================================================

import { useRef, useEffect } from 'react';
import { useEventsStore } from '../../store/events.store';

const ACTION_COLORS: Record<string, string> = {
  'node.add':      '#6bcf7f',
  'node.remove':   '#ff6b6b',
  'edge.connect':  '#4a9eff',
  'edge.remove':   '#ff8e53',
  'param.set':     '#b794f6',
  'branch.save':   '#ffd93d',
  'branch.revert': '#e8aa42',
  'llm.apply':     '#3fa7c7',
  'llm.reject':    '#ff6b6b',
};

export function EventLog() {
  const log    = useEventsStore((s) => s.log);
  const bottom = useRef<HTMLDivElement>(null);

  // Auto-scroll
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }); }, [log.length]);

  return (
    <div
      style={{
        flex:       1,
        overflowY:  'auto',
        fontFamily: 'monospace',
        fontSize:   11,
        padding:    '4px 0',
      }}
    >
      {log.map((entry) => {
        const color = ACTION_COLORS[entry.action] ?? 'var(--text-dim)';
        const wall  = entry.wall.slice(11, 19); // HH:MM:SS
        return (
          <div
            key={entry.id}
            style={{
              display:  'flex',
              gap:      8,
              padding:  '2px 10px',
              borderBottom: '1px solid rgba(255,255,255,0.03)',
              alignItems: 'flex-start',
            }}
          >
            <span style={{ color: 'var(--text-dim)', flexShrink: 0 }}>{wall}</span>
            <span style={{ color, fontWeight: 600, flexShrink: 0 }}>{entry.action}</span>
            <span style={{ color: 'var(--text-dim)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {JSON.stringify(entry.payload).slice(0, 60)}
            </span>
            <span style={{ color: 'var(--border)', flexShrink: 0 }}>#{entry.patchHash}</span>
          </div>
        );
      })}
      <div ref={bottom} />
    </div>
  );
}
