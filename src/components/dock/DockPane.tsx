// ============================================================================
// DOCKPANE.TSX — Output panel container
//
// Configurable panel grid:
//  • Panels can be individually shown/hidden and maximised (fills the pane).
//  • The pane width itself is draggable via a left-edge handle.
//  • In Perform mode the pane expands to fill available space automatically.
//  • A collapsed toolbar at the top lets you re-add hidden panels.
// ============================================================================

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { WaveformPanel }     from './outputs/WaveformPanel';
import { ExpressionPanel }   from './outputs/ExpressionPanel';
import { KaleidoscopePanel } from './outputs/KaleidoscopePanel';
import { CompositePanel }    from './outputs/CompositePanel';
import { visualEngine }      from '../../engine/visual/VisualEngine';

// ── Panel descriptor ──────────────────────────────────────────────────────────

type PanelId = 'expression' | 'waveform' | 'kaleidoscope' | 'composite';

interface PanelMeta {
  id:      PanelId;
  label:   string;
  color:   string;
  dot:     string;
  render:  () => React.ReactNode;
}

const PANEL_ORDER: PanelId[] = ['expression', 'waveform', 'kaleidoscope', 'composite'];

// ── ResizeHandle ──────────────────────────────────────────────────────────────

type ResizeDir = 'h' | 'v';
function ResizeHandle({ dir, onDrag }: { dir: ResizeDir; onDrag: (d: number) => void }) {
  const dragging = useRef(false);
  const lastPos  = useRef(0);

  const onMouseDown = (e: React.MouseEvent) => {
    dragging.current = true;
    lastPos.current  = dir === 'h' ? e.clientX : e.clientY;
    e.preventDefault();
    const onMove = (ev: MouseEvent) => {
      if (!dragging.current) return;
      const pos = dir === 'h' ? ev.clientX : ev.clientY;
      onDrag(pos - lastPos.current);
      lastPos.current = pos;
    };
    const onUp = () => {
      dragging.current = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <div
      onMouseDown={onMouseDown}
      style={{
        flexShrink: 0,
        background: 'var(--border)',
        cursor: dir === 'h' ? 'col-resize' : 'row-resize',
        zIndex: 5,
        transition: 'background 0.15s',
        ...(dir === 'h' ? { width: 4, alignSelf: 'stretch' } : { height: 4, alignSelf: 'stretch' }),
      }}
      onMouseEnter={(e) => { (e.currentTarget as HTMLDivElement).style.background = 'var(--accent-1)'; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.background = 'var(--border)'; }}
    />
  );
}

// ── Panel header ──────────────────────────────────────────────────────────────

function PanelHeader({
  label, dot,
  onMaximize, onHide,
  isMaximized,
}: {
  label: string; dot: string;
  onMaximize: () => void; onHide: () => void;
  isMaximized: boolean;
}) {
  return (
    <div style={{
      padding:      '4px 8px',
      borderBottom: '1px solid var(--border)',
      fontSize:     11,
      fontWeight:   600,
      color:        'var(--text-dim)',
      display:      'flex',
      alignItems:   'center',
      gap:          6,
      userSelect:   'none',
      flexShrink:   0,
    }}>
      <span style={{ display: 'inline-block', width: 7, height: 7, borderRadius: 2, background: dot }} />
      <span style={{ flex: 1 }}>{label}</span>
      {/* Maximize / restore */}
      <button
        onClick={onMaximize}
        title={isMaximized ? 'Restore' : 'Maximize'}
        style={iconBtnStyle}
      >
        {isMaximized ? '⊡' : '⊞'}
      </button>
      {/* Hide */}
      <button onClick={onHide} title="Hide panel" style={iconBtnStyle}>✕</button>
    </div>
  );
}

const iconBtnStyle: React.CSSProperties = {
  background:   'none',
  border:       'none',
  color:        'var(--text-dim)',
  cursor:       'pointer',
  fontSize:     12,
  lineHeight:   1,
  padding:      '1px 3px',
  borderRadius: 3,
  flexShrink:   0,
};

// ── PanelSlot ─────────────────────────────────────────────────────────────────

function PanelSlot({
  meta, style, maximized, maximizedId,
  onMaximize, onHide,
}: {
  meta: PanelMeta;
  style: React.CSSProperties;
  maximized: boolean;
  maximizedId: PanelId | null;
  onMaximize: (id: PanelId) => void;
  onHide: (id: PanelId) => void;
}) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', overflow: 'hidden',
      background: 'var(--surface-2)',
      // Hide (but don't unmount) when something else is maximized
      ...(maximizedId !== null && !maximized ? { display: 'none' } : style),
      ...(maximized ? { position: 'absolute', inset: 0, zIndex: 10 } : {}),
    }}>
      <PanelHeader
        label={meta.label}
        dot={meta.dot}
        isMaximized={maximized}
        onMaximize={() => onMaximize(meta.id)}
        onHide={() => onHide(meta.id)}
      />
      <div style={{ flex: 1, overflow: 'hidden' }}>
        {meta.render()}
      </div>
    </div>
  );
}

// ── DockPane ──────────────────────────────────────────────────────────────────

const MIN_PANE = 200;
const DEFAULT_PANE_W = 380;
const MIN_PANEL = 80;

interface DockPaneProps {
  performMode?: boolean;
}

export function DockPane({ performMode = false }: DockPaneProps) {
  // Which panels are shown
  const [visible, setVisible] = useState<Record<PanelId, boolean>>({
    expression: true, waveform: true, kaleidoscope: true, composite: true,
  });
  // One panel maximized (fills entire pane area), or null for grid view
  const [maximizedId, setMaximizedId] = useState<PanelId | null>(null);

  // Grid split ratios
  const [splitV,  setSplitV]  = useState(50); // left col % of pane
  const [splitH1, setSplitH1] = useState(50); // expression / waveform
  const [splitH2, setSplitH2] = useState(50); // kaleidoscope / composite

  // Pane width (overridden to 100% in perform mode)
  const [paneW,   setPaneW]   = useState(DEFAULT_PANE_W);

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    visualEngine.start();
  }, []);

  // ── Resize handlers ───────────────────────────────────────────────────────

  const handleSplitV  = useCallback((d: number) => {
    const W = containerRef.current?.clientWidth ?? 600;
    setSplitV((v) => Math.max(20, Math.min(80, v + (d / W) * 100)));
  }, []);
  const handleSplitH1 = useCallback((d: number) => {
    const H = containerRef.current?.clientHeight ?? 400;
    setSplitH1((v) => Math.max(15, Math.min(85, v + (d / H) * 100)));
  }, []);
  const handleSplitH2 = useCallback((d: number) => {
    const H = containerRef.current?.clientHeight ?? 400;
    setSplitH2((v) => Math.max(15, Math.min(85, v + (d / H) * 100)));
  }, []);

  // Left-edge drag → resize pane width
  const paneResizing  = useRef(false);
  const lastPaneX     = useRef(0);
  const handlePaneResize = useCallback((e: React.MouseEvent) => {
    paneResizing.current = true;
    lastPaneX.current = e.clientX;
    e.preventDefault();
    const onMove = (ev: MouseEvent) => {
      if (!paneResizing.current) return;
      const delta = lastPaneX.current - ev.clientX; // dragging left → wider
      lastPaneX.current = ev.clientX;
      setPaneW((w) => Math.max(MIN_PANE, w + delta));
    };
    const onUp = () => {
      paneResizing.current = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }, []);

  // ── Panel actions ─────────────────────────────────────────────────────────

  const handleMaximize = useCallback((id: PanelId) => {
    setMaximizedId((cur) => cur === id ? null : id);
  }, []);

  const handleHide = useCallback((id: PanelId) => {
    setVisible((v) => ({ ...v, [id]: false }));
    // If we were maximized, un-maximize
    setMaximizedId((cur) => cur === id ? null : cur);
  }, []);

  const handleShow = useCallback((id: PanelId) => {
    setVisible((v) => ({ ...v, [id]: true }));
  }, []);

  // ── Panel metadata ────────────────────────────────────────────────────────

  const PANELS: Record<PanelId, PanelMeta> = {
    expression: {
      id: 'expression', label: 'Expression', color: 'var(--node-visual)', dot: '#4a9eff',
      render: () => <ExpressionPanel width={400} height={300} />,
    },
    waveform: {
      id: 'waveform', label: 'Waveform', color: 'var(--accent-2)', dot: '#6bcf7f',
      render: () => <WaveformPanel width={400} height={150} />,
    },
    kaleidoscope: {
      id: 'kaleidoscope', label: 'Kaleidoscope', color: 'var(--node-visual)', dot: '#b794f6',
      render: () => <KaleidoscopePanel width={400} height={300} />,
    },
    composite: {
      id: 'composite', label: 'Composite', color: 'var(--accent-1)', dot: '#6bcf7f',
      render: () => <CompositePanel width={400} height={300} />,
    },
  };

  // Which panels are visible
  const visIds = PANEL_ORDER.filter((id) => visible[id]);
  const hiddenIds = PANEL_ORDER.filter((id) => !visible[id]);

  // Left / right column panels
  const leftIds  = visIds.filter((id) => id === 'expression' || id === 'waveform');
  const rightIds = visIds.filter((id) => id === 'kaleidoscope' || id === 'composite');
  const hasLeft  = leftIds.length > 0;
  const hasRight = rightIds.length > 0;

  const paneStyle: React.CSSProperties = performMode
    ? { flex: 1 }
    : { width: paneW, flexShrink: 0 };

  return (
    <div
      style={{
        ...paneStyle,
        background:    'var(--surface)',
        borderLeft:    '1px solid var(--border)',
        display:       'flex',
        flexDirection: 'column',
        overflow:      'hidden',
        minWidth:      MIN_PANE,
        position:      'relative',
      }}
    >
      {/* Left-edge drag handle (hidden in perform mode — pane fills available space) */}
      {!performMode && (
        <div
          onMouseDown={handlePaneResize}
          style={{
            position:  'absolute',
            left:      0,
            top:       0,
            bottom:    0,
            width:     6,
            cursor:    'col-resize',
            zIndex:    20,
            background: 'transparent',
          }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLDivElement).style.background = 'var(--accent-1)'; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.background = 'transparent'; }}
        />
      )}

      {/* Toolbar: title + hidden panel restore buttons */}
      <div style={{
        padding:       '5px 10px 5px 14px',
        borderBottom:  '1px solid var(--border)',
        fontSize:      11,
        fontWeight:    700,
        color:         'var(--text-dim)',
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        flexShrink:    0,
        display:       'flex',
        alignItems:    'center',
        gap:           6,
      }}>
        <span>Outputs</span>
        <div style={{ flex: 1 }} />
        {/* Re-add hidden panels */}
        {hiddenIds.map((id) => (
          <button
            key={id}
            onClick={() => handleShow(id)}
            title={`Show ${PANELS[id].label}`}
            style={{
              background:   'none',
              border:       '1px solid var(--border)',
              borderRadius: 4,
              color:        'var(--text-dim)',
              fontSize:     10,
              padding:      '1px 6px',
              cursor:       'pointer',
            }}
          >
            + {PANELS[id].label}
          </button>
        ))}
      </div>

      {/* Empty state */}
      {visIds.length === 0 && (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-dim)', fontSize: 12 }}>
          No panels — use + buttons above to restore.
        </div>
      )}

      {/* Panel grid body */}
      {visIds.length > 0 && (
        <div ref={containerRef} style={{ flex: 1, display: 'flex', overflow: 'hidden', position: 'relative' }}>

          {/* Maximized overlay */}
          {maximizedId && visible[maximizedId] && (
            <PanelSlot
              meta={PANELS[maximizedId]}
              style={{ flex: 1 }}
              maximized={true}
              maximizedId={maximizedId}
              onMaximize={handleMaximize}
              onHide={handleHide}
            />
          )}

          {/* Grid view (hidden when something is maximized via CSS) */}
          <div style={{
            flex: 1, display: 'flex', overflow: 'hidden',
            visibility: maximizedId ? 'hidden' : 'visible',
            position: 'relative',
          }}>
            {/* Left column */}
            {hasLeft && (
              <div style={{ flex: `0 0 ${hasRight ? splitV : 100}%`, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: MIN_PANEL }}>
                {leftIds.map((id, idx) => (
                  <React.Fragment key={id}>
                    {idx > 0 && <ResizeHandle dir="v" onDrag={handleSplitH1} />}
                    <div style={{
                      flex: leftIds.length === 1 ? 1 : (id === 'expression' ? `0 0 ${splitH1}%` : 1),
                      display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: MIN_PANEL,
                    }}>
                      <PanelHeader
                        label={PANELS[id].label}
                        dot={PANELS[id].dot}
                        isMaximized={false}
                        onMaximize={() => handleMaximize(id)}
                        onHide={() => handleHide(id)}
                      />
                      <div style={{ flex: 1, overflow: 'hidden' }}>
                        {PANELS[id].render()}
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            )}

            {/* Column divider */}
            {hasLeft && hasRight && <ResizeHandle dir="h" onDrag={handleSplitV} />}

            {/* Right column */}
            {hasRight && (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: MIN_PANEL }}>
                {rightIds.map((id, idx) => (
                  <React.Fragment key={id}>
                    {idx > 0 && <ResizeHandle dir="v" onDrag={handleSplitH2} />}
                    <div style={{
                      flex: rightIds.length === 1 ? 1 : (id === 'kaleidoscope' ? `0 0 ${splitH2}%` : 1),
                      display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: MIN_PANEL,
                    }}>
                      <PanelHeader
                        label={PANELS[id].label}
                        dot={PANELS[id].dot}
                        isMaximized={false}
                        onMaximize={() => handleMaximize(id)}
                        onHide={() => handleHide(id)}
                      />
                      <div style={{ flex: 1, overflow: 'hidden' }}>
                        {PANELS[id].render()}
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            )}

            {/* Single column: if only one side has panels, it takes full width */}
            {!hasLeft && hasRight && (
              /* Right-only: already handled above since hasLeft=false → no divider, right flex:1 */
              null
            )}
          </div>
        </div>
      )}
    </div>
  );
}
