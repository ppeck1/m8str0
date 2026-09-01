// ============================================================================
// APP.TSX — Root layout: Toolbar | TransportBar | GraphPane | DockPane
// ============================================================================

import { useEffect, useState, useCallback } from 'react';
import { ReactFlowProvider } from '@xyflow/react';

import { Toolbar, type AppMode, type SampleEntry } from './components/toolbar/Toolbar';
import { TransportBar } from './components/transport/TransportBar';
import { NodePalette } from './components/graph/NodePalette';
import { PatchEditor } from './components/graph/PatchEditor';
import { DockPane } from './components/dock/DockPane';
import { EventLog } from './components/history/EventLog';
import { BranchHistory } from './components/history/BranchHistory';
import { ComposerWorkspace } from './components/composer/ComposerWorkspace';

import { usePatchStore } from './store/patch.store';
import { useEngineStore } from './store/engine.store';
import { useEventsStore } from './store/events.store';

import { audioEngine } from './engine/audio/AudioEngine';
import { visualEngine } from './engine/visual/VisualEngine';
import { applyTheme } from './utils/colorUtils';
import { scheduleAutosave, savePatch, loadPatch, listPatches } from './persistence/autosave';
import { saveBranch } from './persistence/history';
import { exportPatch, importPatch } from './persistence/patchIO';
import { exportScoreBundle } from './export/scoreExport';
import { normalizePatch } from './persistence/patchSchema';
import { compositionPlayer } from './composition/CompositionPlayer';

// ── Wire engine callbacks to stores ─────────────────────────────────────────
audioEngine.onGovernorChange = (state, flipped) => {
  useEngineStore.getState().setGovernor(state, flipped);
};
audioEngine.onRMSUpdate = (rms) => {
  useEngineStore.getState().setRMS(rms);
};

// ── Side panel tabs ───────────────────────────────────────────────────────────
type SideTab = 'log' | 'branches';

export function App() {
  const [mode, setMode] = useState<AppMode>('graph');
  const [sideTab, setSideTab] = useState<SideTab>('log');

  const patch       = usePatchStore((s) => s.patch);
  const isDirty     = usePatchStore((s) => s.isDirty);
  const markClean   = usePatchStore((s) => s.markClean);
  const newPatch    = usePatchStore((s) => s.newPatch);
  const loadPatchFn = usePatchStore((s) => s.loadPatch);

  const appendEvent   = useEventsStore((s) => s.appendEvent);
  const createBranch  = useEventsStore((s) => s.createBranch);

  // ── Apply theme to CSS vars on every patch theme change ───────────────────
  useEffect(() => { applyTheme(patch.theme as unknown as Record<string, string>); }, [patch.theme]);

  // ── Start visual engine on mount ─────────────────────────────────────────
  useEffect(() => {
    visualEngine.start();
    return () => { visualEngine.stop(); };
  }, []);

  // ── Escape key exits Perform mode ────────────────────────────────────────
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMode((m) => m === 'perform' ? 'graph' : m);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // ── Autosave subscription ─────────────────────────────────────────────────
  useEffect(() => {
    if (!isDirty) return;
    scheduleAutosave(patch, () => { markClean(); });
  }, [isDirty, patch, markClean]);

  // ── Try to restore last patch on first load ───────────────────────────────
  useEffect(() => {
    listPatches().then((list) => {
      if (list.length > 0) {
        loadPatch(list[0].id).then((p) => {
          if (p) loadPatchFn(p);
        });
      }
    }).catch(() => {/* first run, no DB yet */});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Handlers ─────────────────────────────────────────────────────────────
  const handleNew = useCallback(() => {
    if (isDirty && !confirm('Unsaved changes — start new patch?')) return;
    newPatch();
    appendEvent('patch.new', {}, 'new00000');
  }, [isDirty, newPatch, appendEvent]);

  const handleSaveBranch = useCallback(async () => {
    const label = prompt('Branch label:', `Branch ${new Date().toLocaleTimeString()}`) ?? 'Unnamed';
    const snap  = createBranch(label, patch);
    await saveBranch(snap);
    await savePatch(patch);
    markClean();
    appendEvent('branch.save', { label, branchId: snap.id }, patch.id.slice(0, 8));
  }, [patch, createBranch, appendEvent, markClean]);

  const handleExport = useCallback(() => {
    exportPatch(patch);
    appendEvent('patch.export', { name: patch.name }, patch.id.slice(0, 8));
  }, [patch, appendEvent]);

  const handleExportScore = useCallback(() => {
    const score = exportScoreBundle(patch);
    appendEvent('score.export', { name: patch.name, voices: score.voices.length, warnings: score.warnings.length }, patch.id.slice(0, 8));
    if (score.warnings.length > 0) {
      alert(`Score exported with ${score.warnings.length} warning(s). Check the .m8score.json file for details.`);
    }
  }, [patch, appendEvent]);

  const handleImport = useCallback(async () => {
    try {
      const imported = await importPatch();
      loadPatchFn(imported);
      appendEvent('patch.import', { name: imported.name }, imported.id.slice(0, 8));
    } catch (err) {
      alert(`Import failed: ${(err as Error).message}`);
    }
  }, [loadPatchFn, appendEvent]);

  const handlePanic = useCallback(() => {
    compositionPlayer.stop();
    audioEngine.cancelMasterRecording();
    audioEngine.panic();
    appendEvent('panic', {}, patch.id.slice(0, 8));
  }, [patch.id, appendEvent]);

  const handleLoadSample = useCallback(async (url: string) => {
    try {
      const res  = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = normalizePatch(await res.json());
      loadPatchFn(data);
      appendEvent('patch.import', { name: data.name }, data.id.slice(0, 8));
    } catch (err) {
      alert(`Could not load sample: ${(err as Error).message}`);
    }
  }, [loadPatchFn, appendEvent]);

  const handleModeChange = useCallback((nextMode: AppMode) => {
    if (mode === 'composer' && nextMode !== 'composer') {
      compositionPlayer.stop();
      audioEngine.cancelMasterRecording();
    }
    setMode(nextMode);
  }, [mode]);

  const SAMPLES: SampleEntry[] = [
    { name: 'Coheronia Adaptive Suite', url: '/coheronia-adaptive-suite.m8patch' },
    { name: '🌙 Clair de Lune',  url: '/clair-de-lune.m8patch' },
    { name: '✦ Aurora',          url: '/aurora.m8patch'         },
    { name: '⚙ Clockwork',       url: '/clockwork.m8patch'      },
    { name: '〰 Drift',           url: '/drift.m8patch'          },
  ];

  // ── Layout logic based on mode ────────────────────────────────────────────
  const showGraph   = mode === 'graph' || mode === 'dock';
  const showPalette = mode === 'graph';
  const showSide    = mode === 'graph';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100vw', height: '100vh', overflow: 'hidden', background: 'var(--bg)' }}>
      {/* Top bar area */}
      {mode !== 'perform' && (
        <>
          <Toolbar
            mode={mode}
            onModeChange={handleModeChange}
            onNew={handleNew}
            onSave={handleSaveBranch}
            onExport={handleExport}
            onExportScore={handleExportScore}
            onImport={handleImport}
            onLoadSample={handleLoadSample}
            onPanic={handlePanic}
            patchName={patch.name}
            isDirty={isDirty}
            samples={SAMPLES}
          />
          {mode !== 'composer' && <TransportBar />}
        </>
      )}

      {/* Perform mode: fixed transport + escape strip */}
      {mode === 'perform' && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100, display: 'flex', flexDirection: 'column' }}>
          {/* Escape bar — always accessible in perform mode */}
          <div
            style={{
              display:        'flex',
              alignItems:     'center',
              gap:            6,
              padding:        '3px 12px',
              background:     'rgba(10,10,15,0.92)',
              borderBottom:   '1px solid var(--border)',
              backdropFilter: 'blur(8px)',
            }}
          >
            {(['graph', 'composer', 'dock', 'perform'] as AppMode[]).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                style={{
                  background:   m === mode ? 'var(--accent-1)' : 'none',
                  border:       `1px solid ${m === mode ? 'var(--accent-1)' : 'var(--border)'}`,
                  borderRadius: 4,
                  color:        m === mode ? '#fff' : 'var(--text-dim)',
                  padding:      '2px 10px',
                  fontSize:     11,
                  fontWeight:   m === mode ? 600 : 400,
                  cursor:       'pointer',
                }}
              >
                  {m === 'graph' ? '⬡ Graph' : m === 'composer' ? '⌁ Composer' : m === 'dock' ? '▦ Dock' : '◉ Perform'}
              </button>
            ))}
            <div style={{ flex: 1 }} />
            <span style={{ fontSize: 10, color: 'var(--text-dim)', opacity: 0.6 }}>ESC = Graph</span>
          </div>
          <TransportBar />
        </div>
      )}

      {/* Main content — offset for perform fixed bars (escape strip ~28px + transport ~48px) */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden', position: 'relative', paddingTop: mode === 'perform' ? 76 : 0 }}>
        {mode === 'composer' && <ComposerWorkspace />}

        {/* Node palette — only in graph mode */}
        {showPalette && <NodePalette />}

        {/* Graph editor — graph + dock modes */}
        {showGraph && (
          <ReactFlowProvider>
            <div style={{ flex: 1, position: 'relative', pointerEvents: mode === 'dock' ? 'none' : 'auto', opacity: mode === 'dock' ? 0.4 : 1 }}>
              <PatchEditor />
            </div>
          </ReactFlowProvider>
        )}

        {/* Dock pane — always visible as right panel; expands to fill in perform mode */}
        {mode !== 'composer' && <DockPane performMode={mode === 'perform'} />}

        {/* Side history panel */}
        {showSide && (
          <div
            style={{
              width:        280,
              background:   'var(--surface)',
              borderLeft:   '1px solid var(--border)',
              display:      'flex',
              flexDirection: 'column',
              overflow:     'hidden',
              flexShrink:   0,
            }}
          >
            {/* Tab bar */}
            <div style={{ display: 'flex', borderBottom: '1px solid var(--border)' }}>
              {(['log', 'branches'] as SideTab[]).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setSideTab(tab)}
                  style={{
                    flex:        1,
                    background:  sideTab === tab ? 'var(--surface-2)' : 'none',
                    border:      'none',
                    borderBottom: sideTab === tab ? '2px solid var(--accent-1)' : '2px solid transparent',
                    color:       sideTab === tab ? 'var(--text)' : 'var(--text-dim)',
                    padding:     '6px',
                    fontSize:    11,
                    cursor:      'pointer',
                    fontWeight:  sideTab === tab ? 600 : 400,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                  }}
                >
                  {tab === 'log' ? '⌖ Events' : '⎇ Branches'}
                </button>
              ))}
            </div>
            {/* Tab content */}
            {sideTab === 'log'      && <EventLog />}
            {sideTab === 'branches' && <BranchHistory />}
          </div>
        )}
      </div>
    </div>
  );
}
