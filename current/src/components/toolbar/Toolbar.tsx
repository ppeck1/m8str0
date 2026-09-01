// ============================================================================
// TOOLBAR.TSX — Mode switch: Graph / Dock / Perform + Patch menu
// ============================================================================

import { useState, useRef, useEffect } from 'react';
import type { CSSProperties } from 'react';
import { ThemeControl } from './ThemeControl';

export type AppMode = 'graph' | 'composer' | 'dock' | 'perform';

export interface SampleEntry {
  name: string;
  url:  string;
}

interface ToolbarProps {
  mode:          AppMode;
  onModeChange:  (mode: AppMode) => void;
  onNew:         () => void;
  onSave:        () => void;
  onExport:      () => void;
  onExportScore: () => void;
  onImport:      () => void;
  onLoadSample:  (url: string) => void;
  onPanic:       () => void;
  patchName:     string;
  isDirty:       boolean;
  samples:       SampleEntry[];
}

const MODES: { id: AppMode; label: string; title: string }[] = [
  { id: 'graph',   label: '⬡ Graph',   title: 'Graph Edit — node editing active' },
  { id: 'composer',label: '⌁ Composer',title: 'CANON Composer — plan and inspect musical trajectories' },
  { id: 'dock',    label: '▦ Dock',    title: 'Dock Arrange — output panel layout' },
  { id: 'perform', label: '◉ Perform', title: 'Perform — minimal UI, full outputs' },
];

export function Toolbar({
  mode, onModeChange,
  onNew, onSave, onExport, onExportScore, onImport, onLoadSample, onPanic,
  patchName, isDirty, samples,
}: ToolbarProps) {
  const [samplesOpen, setSamplesOpen] = useState(false);
  const samplesRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (samplesRef.current && !samplesRef.current.contains(e.target as Node)) {
        setSamplesOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div
      className="app-toolbar"
      style={{
        height:       36,
        background:   'var(--surface-2)',
        borderBottom: '1px solid var(--border)',
        display:      'flex',
        alignItems:   'center',
        gap:          8,
        padding:      '0 12px',
        flexShrink:   0,
        zIndex:       20,
      }}
    >
      {/* Patch name */}
      <span className="toolbar-patch-name" style={{ fontSize: 12, color: 'var(--text)', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {patchName}{isDirty ? ' •' : ''}
      </span>

      <div className="toolbar-divider" style={{ width: 1, height: 20, background: 'var(--border)' }} />

      {/* Mode buttons */}
      {MODES.map((m) => (
        <button
          key={m.id}
          onClick={() => onModeChange(m.id)}
          title={m.title}
          style={{
            background:   mode === m.id ? 'var(--accent-1)' : 'none',
            border:       `1px solid ${mode === m.id ? 'var(--accent-1)' : 'var(--border)'}`,
            borderRadius: 4,
            color:        mode === m.id ? '#fff' : 'var(--text-dim)',
            padding:      '2px 10px',
            fontSize:     11,
            fontWeight:   mode === m.id ? 600 : 400,
            cursor:       'pointer',
            transition:   'all 0.15s',
          }}
        >
          {m.label}
        </button>
      ))}

      <div className="toolbar-divider" style={{ width: 1, height: 20, background: 'var(--border)' }} />

      {/* File actions */}
      <button className="toolbar-file-action toolbar-secondary" onClick={onNew} style={menuBtnStyle}>New</button>
      <button className="toolbar-file-action" onClick={onSave} style={menuBtnStyle}>Save Branch</button>
      <button className="toolbar-file-action" onClick={onExport} style={menuBtnStyle}>Export</button>
      <button className="toolbar-file-action toolbar-secondary" onClick={onExportScore} style={menuBtnStyle} title="Export score JSON + MIDI">Score</button>
      <button className="toolbar-file-action toolbar-secondary" onClick={onImport} style={menuBtnStyle}>Import</button>

      {/* Samples dropdown */}
      {samples.length > 0 && (
        <div ref={samplesRef} style={{ position: 'relative' }}>
          <button
            onClick={() => setSamplesOpen((o) => !o)}
            style={{
              ...menuBtnStyle,
              border: `1px solid ${samplesOpen ? 'var(--accent-2)' : 'var(--border)'}`,
              color:  samplesOpen ? 'var(--accent-2)' : 'var(--text-dim)',
            }}
          >
            ♪ Samples ▾
          </button>

          {samplesOpen && (
            <div
              style={{
                position:   'absolute',
                top:        '100%',
                left:       0,
                marginTop:  4,
                background: 'var(--surface)',
                border:     '1px solid var(--border)',
                borderRadius: 6,
                boxShadow:  '0 8px 24px rgba(0,0,0,0.5)',
                minWidth:   180,
                zIndex:     999,
                overflow:   'hidden',
              }}
            >
              {samples.map((s) => (
                <button
                  key={s.url}
                  onClick={() => { onLoadSample(s.url); setSamplesOpen(false); }}
                  style={{
                    display:    'block',
                    width:      '100%',
                    background: 'none',
                    border:     'none',
                    borderBottom: '1px solid var(--border)',
                    color:      'var(--text)',
                    padding:    '8px 14px',
                    fontSize:   12,
                    textAlign:  'left',
                    cursor:     'pointer',
                    transition: 'background 0.1s',
                  }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.background = 'var(--surface-2)'; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.background = 'none'; }}
                >
                  {s.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="toolbar-spacer" style={{ flex: 1 }} />

      {/* Theme editor */}
      <ThemeControl />

      <div className="toolbar-divider" style={{ width: 1, height: 20, background: 'var(--border)' }} />

      {/* Panic */}
      <button
        onClick={onPanic}
        title="Panic: mute all + reset governor"
        style={{
          background:   'none',
          border:       '1px solid var(--critical)',
          borderRadius: 4,
          color:        'var(--critical)',
          padding:      '2px 10px',
          fontSize:     11,
          fontWeight:   700,
          cursor:       'pointer',
          letterSpacing: '0.05em',
        }}
      >
        ⚠ PANIC
      </button>
    </div>
  );
}

const menuBtnStyle: CSSProperties = {
  background:   'none',
  border:       '1px solid var(--border)',
  borderRadius: 4,
  color:        'var(--text-dim)',
  padding:      '2px 8px',
  fontSize:     11,
  cursor:       'pointer',
};
