import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  NodeResizer,
  ReactFlow,
  ReactFlowProvider,
  useNodesState,
  type Node,
  type NodeProps,
  type NodeTypes,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  cloneComposerLayout,
  COMPOSER_LAYOUT_PRESETS,
  createComposerViewNode,
  DEFAULT_COMPOSER_LAYOUT_NAME,
  isComposerWorkspaceLayout,
} from '../../composition/composerLayouts';
import type {
  ComposerViewNode as ComposerViewNodeConfig,
  ComposerViewType,
  ComposerWorkspaceLayout,
  CompositionPlan,
  MusicalPresentationState,
} from '../../types/composition';
import { CanonSideProjection } from './CanonSideView';
import { CanonSpatialView } from './CanonSpatialView';
import { CanonMetricsView, CoherenceBreakdownView, MusicalBodyRadarView } from './CanonTransverseView';
import { PhaseLanes } from './PhaseLanes';
import { VoiceOrchestrationView, type ComposerViewDensity, type VoiceOrchestrationOptions } from './VoiceOrchestrationView';

interface ComposerCanvasProps {
  plan: CompositionPlan;
  beat: number;
  state: MusicalPresentationState;
  onSeek: (beat: number) => void;
}

interface ComposerProjectionProps extends ComposerCanvasProps {
  width: number;
  height: number;
  density: ComposerViewDensity;
  options: Record<string, unknown>;
}

interface ComposerViewRegistryEntry {
  label: string;
  shortLabel: string;
  description: string;
  defaultWidth: number;
  defaultHeight: number;
  minWidth: number;
  minHeight: number;
  render: (props: ComposerProjectionProps) => ReactNode;
}

interface ComposerViewNodeData extends Record<string, unknown> {
  config: ComposerViewNodeConfig;
}

type ComposerFlowNode = Node<ComposerViewNodeData, 'composerView'>;

interface ComposerCanvasContextValue extends ComposerCanvasProps {
  removeView: (id: string) => void;
  toggleLock: (id: string) => void;
  toggleMinimize: (id: string) => void;
  updateOptions: (id: string, options: Record<string, unknown>) => void;
}

const CanvasContext = createContext<ComposerCanvasContextValue | null>(null);
const LAST_LAYOUT_KEY = 'm8str0.composer-layout.last.v1';
const SAVED_LAYOUTS_KEY = 'm8str0.composer-layout.saved.v1';

const COMPOSER_VIEW_REGISTRY: Record<ComposerViewType, ComposerViewRegistryEntry> = {
  'transverse-body': {
    label: 'Musical Body', shortLabel: 'Body', description: 'Transverse state radar with subtle candidate overlays.',
    defaultWidth: 430, defaultHeight: 370, minWidth: 280, minHeight: 240,
    render: ({ plan, beat, state }) => <MusicalBodyRadarView plan={plan} beat={beat} state={state} />,
  },
  phase: {
    label: 'Multiscale Phase', shortLabel: 'Phase', description: 'Normalized phase rulers and actual-time boundary alignment.',
    defaultWidth: 540, defaultHeight: 370, minWidth: 340, minHeight: 275,
    render: ({ plan, beat, state }) => <PhaseLanes plan={plan} beat={beat} state={state} />,
  },
  'voice-orchestration': {
    label: 'Voice Orchestration', shortLabel: 'Voices', description: 'Register × estimated spectral footprints and intersections.',
    defaultWidth: 650, defaultHeight: 390, minWidth: 330, minHeight: 240,
    render: ({ plan, beat, density, options }) => <VoiceOrchestrationView plan={plan} beat={beat} density={density} options={options as VoiceOrchestrationOptions} />,
  },
  'canon-metrics': {
    label: 'CANON Metrics', shortLabel: 'Metrics', description: 'Cₓ, Aₛ, Ωᵥ, Π, and Γ at the presentation slice.',
    defaultWidth: 330, defaultHeight: 300, minWidth: 230, minHeight: 210,
    render: ({ state }) => <CanonMetricsView state={state} />,
  },
  coherence: {
    label: 'Cₓ Decomposition', shortLabel: 'Cₓ', description: 'Inspect the component evidence behind cross-plane coherence.',
    defaultWidth: 440, defaultHeight: 330, minWidth: 300, minHeight: 220,
    render: ({ state }) => <CoherenceBreakdownView state={state} />,
  },
  'time-body-3d': {
    label: 'Time Body 3D', shortLabel: '3D Body', description: 'Orbitable longitudinal body with composite or voice projections.',
    defaultWidth: 860, defaultHeight: 560, minWidth: 390, minHeight: 300,
    render: ({ plan, beat, state, onSeek }) => <CanonSpatialView plan={plan} beat={beat} state={state} mode="time-body" onSeek={onSeek} />,
  },
  'state-terrain': {
    label: 'State Terrain 3D', shortLabel: 'Terrain', description: 'History, candidates, and the observable projection of K.',
    defaultWidth: 900, defaultHeight: 590, minWidth: 420, minHeight: 320,
    render: ({ plan, beat, state, onSeek }) => <CanonSpatialView plan={plan} beat={beat} state={state} mode="state-terrain" onSeek={onSeek} />,
  },
  'side-2d': {
    label: 'Side Analysis', shortLabel: 'Side', description: 'Layers, composite whole body, and score overlay over time.',
    defaultWidth: 920, defaultHeight: 510, minWidth: 460, minHeight: 300,
    render: ({ plan, beat, state, onSeek }) => <CanonSideProjection plan={plan} beat={beat} state={state} onSeek={onSeek} />,
  },
  history: {
    label: 'History H', shortLabel: 'History', description: 'Compact path-dependent musical memory at the current state.',
    defaultWidth: 470, defaultHeight: 310, minWidth: 280, minHeight: 190,
    render: ({ state }) => <HistoryProjection state={state} />,
  },
  constraints: {
    label: 'Constraint Set K', shortLabel: 'Constraints', description: 'Active invariant boundaries, margin, and pressure.',
    defaultWidth: 540, defaultHeight: 360, minWidth: 320, minHeight: 220,
    render: ({ plan, state }) => <ConstraintProjection plan={plan} state={state} />,
  },
};

const nodeTypes = { composerView: ComposerProjectionNode } satisfies NodeTypes;

export function ComposerCanvas(props: ComposerCanvasProps) {
  return <ReactFlowProvider><ComposerCanvasInner {...props} /></ReactFlowProvider>;
}

function ComposerCanvasInner(props: ComposerCanvasProps) {
  const initialLayout = useRef(readLastLayout());
  const [activeLayoutName, setActiveLayoutName] = useState(initialLayout.current.name);
  const [savedLayouts, setSavedLayouts] = useState<Record<string, ComposerWorkspaceLayout>>(readSavedLayouts);
  const [addType, setAddType] = useState<ComposerViewType>('voice-orchestration');
  const [canvasRevision, setCanvasRevision] = useState(0);
  const [nodes, setNodes, onNodesChange] = useNodesState<ComposerFlowNode>(layoutToFlowNodes(initialLayout.current));

  useEffect(() => {
    try {
      localStorage.setItem(LAST_LAYOUT_KEY, JSON.stringify(flowNodesToLayout(nodes, activeLayoutName)));
    } catch { /* local persistence is best-effort */ }
  }, [activeLayoutName, nodes]);

  const removeView = (id: string) => setNodes((current) => current.filter((node) => node.id !== id));
  const toggleLock = (id: string) => setNodes((current) => current.map((node) => {
    if (node.id !== id) return node;
    const locked = !node.data.config.locked;
    return { ...node, draggable: !locked, data: { config: { ...node.data.config, locked } } };
  }));
  const toggleMinimize = (id: string) => setNodes((current) => current.map((node) => {
    if (node.id !== id) return node;
    const config = node.data.config;
    const minimized = !config.minimized;
    const currentHeight = numericDimension(node.measured?.height ?? node.height ?? node.style?.height, config.height);
    const restoreHeight = numericDimension(config.options.restoreHeight, config.height);
    return {
      ...node,
      style: { ...node.style, height: minimized ? 43 : restoreHeight },
      data: { config: { ...config, minimized, options: { ...config.options, restoreHeight: minimized ? currentHeight : restoreHeight } } },
    };
  }));
  const updateOptions = (id: string, options: Record<string, unknown>) => setNodes((current) => current.map((node) => node.id === id
    ? { ...node, data: { config: { ...node.data.config, options: { ...node.data.config.options, ...options } } } }
    : node));

  const contextValue = useMemo<ComposerCanvasContextValue>(() => ({
    ...props, removeView, toggleLock, toggleMinimize, updateOptions,
  // Function identities intentionally follow node state; projection content is inexpensive.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [props.plan, props.beat, props.state, props.onSeek, setNodes]);

  const namedLayouts = { ...COMPOSER_LAYOUT_PRESETS, ...savedLayouts };
  const loadLayout = (name: string) => {
    const selected = namedLayouts[name];
    if (!selected) return;
    setActiveLayoutName(name);
    setNodes(layoutToFlowNodes(cloneComposerLayout(selected)));
    setCanvasRevision((value) => value + 1);
  };
  const addView = () => {
    const entry = COMPOSER_VIEW_REGISTRY[addType];
    let nodeIndex = nodes.length;
    while (nodes.some((node) => node.id === `view-${addType}-${nodeIndex + 1}`)) nodeIndex += 1;
    const config = createComposerViewNode(addType, nodeIndex, entry.defaultWidth, entry.defaultHeight, addType === 'voice-orchestration'
      ? { showOverlap: true, showInactive: true, showOnsets: true, showLabels: true }
      : {});
    setNodes((current) => [...current, layoutNodeToFlowNode(config)]);
    setActiveLayoutName('Unsaved workspace');
  };
  const saveLayout = () => {
    const requested = window.prompt('Workspace name:', activeLayoutName === 'Unsaved workspace' ? 'My Composer View' : activeLayoutName);
    const requestedName = requested?.trim();
    if (!requestedName) return;
    const name = COMPOSER_LAYOUT_PRESETS[requestedName] ? `${requestedName} Copy` : requestedName;
    const saved = flowNodesToLayout(nodes, name);
    const nextSaved = { ...savedLayouts, [name]: saved };
    setSavedLayouts(nextSaved);
    setActiveLayoutName(name);
    try { localStorage.setItem(SAVED_LAYOUTS_KEY, JSON.stringify(nextSaved)); } catch { /* best-effort */ }
  };

  return (
    <section className="composer-canvas-shell" aria-label="Composer projection canvas">
      <header className="composer-canvas-toolbar">
        <div className="composer-add-view">
          <b>+ ADD VIEW</b>
          <select aria-label="Projection view to add" value={addType} onChange={(event) => setAddType(event.target.value as ComposerViewType)}>
            {Object.entries(COMPOSER_VIEW_REGISTRY).map(([type, entry]) => <option key={type} value={type}>{entry.label}</option>)}
          </select>
          <button onClick={addView}>Add</button>
        </div>
        <div className="composer-layout-control">
          <span>Layout</span>
          <select aria-label="Composer layout" value={namedLayouts[activeLayoutName] ? activeLayoutName : ''} onChange={(event) => loadLayout(event.target.value)}>
            {!namedLayouts[activeLayoutName] && <option value="">{activeLayoutName}</option>}
            <optgroup label="Built in">{Object.keys(COMPOSER_LAYOUT_PRESETS).map((name) => <option key={name}>{name}</option>)}</optgroup>
            {Object.keys(savedLayouts).length > 0 && <optgroup label="Saved">{Object.keys(savedLayouts).map((name) => <option key={name}>{name}</option>)}</optgroup>}
          </select>
          <button onClick={saveLayout}>Save layout</button>
          <button onClick={() => loadLayout(namedLayouts[activeLayoutName] ? activeLayoutName : DEFAULT_COMPOSER_LAYOUT_NAME)}>Reset</button>
        </div>
      </header>
      <div className="composer-canvas">
        <CanvasContext.Provider value={contextValue}>
          <ReactFlow
            key={canvasRevision}
            nodes={nodes}
            edges={[]}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            fitView
            fitViewOptions={{ padding: 0.08 }}
            minZoom={0.28}
            maxZoom={1.8}
            nodesConnectable={false}
            elevateNodesOnSelect
            proOptions={{ hideAttribution: true }}
            deleteKeyCode="Delete"
          >
            <Background variant={BackgroundVariant.Dots} gap={22} size={1} color="var(--border)" />
            <Controls showInteractive={false} />
            <MiniMap pannable zoomable nodeColor="var(--composer-violet)" nodeStrokeColor="var(--surface)" />
          </ReactFlow>
        </CanvasContext.Provider>
      </div>
      <footer className="composer-canvas-help">Projection nodes observe the shared presentation state x̂(t). They do not enter PortBus or govern audio.</footer>
    </section>
  );
}

function ComposerProjectionNode({ id, data, selected }: NodeProps<ComposerFlowNode>) {
  const context = useContext(CanvasContext);
  const [showOptions, setShowOptions] = useState(false);
  const [contentRef, size, density] = useProjectionDensity();
  if (!context) return null;
  const config = data.config;
  const entry = COMPOSER_VIEW_REGISTRY[config.viewType];
  return (
    <article className={`composer-view-node density-${density}${config.minimized ? ' minimized' : ''}${config.locked ? ' locked' : ''}`}>
      <NodeResizer isVisible={selected && !config.locked && !config.minimized} minWidth={entry.minWidth} minHeight={entry.minHeight} color="var(--composer-mint)" />
      <header className="composer-view-node-header">
        <div><span>{entry.shortLabel}</span><strong>{config.title ?? entry.label}</strong></div>
        <div className="composer-view-node-actions nodrag">
          {config.viewType === 'voice-orchestration' && <button title="View options" aria-label="View options" className={showOptions ? 'active' : ''} onClick={() => setShowOptions((value) => !value)}>⚙</button>}
          <button title={config.locked ? 'Unlock position' : 'Lock position'} aria-label={config.locked ? 'Unlock position' : 'Lock position'} onClick={() => context.toggleLock(id)}>{config.locked ? '◆' : '◇'}</button>
          <button title={config.minimized ? 'Restore view' : 'Minimize view'} aria-label={config.minimized ? 'Restore view' : 'Minimize view'} onClick={() => context.toggleMinimize(id)}>{config.minimized ? '□' : '—'}</button>
          <button title="Remove view" aria-label="Remove view" onClick={() => context.removeView(id)}>×</button>
        </div>
      </header>
      {!config.minimized && (
        <div ref={contentRef} className="composer-view-node-content nodrag nowheel">
          {showOptions && config.viewType === 'voice-orchestration' && <VoiceViewOptions config={config} onUpdate={(options) => context.updateOptions(id, options)} />}
          {entry.render({ ...context, width: size.width, height: size.height, density, options: config.options })}
        </div>
      )}
    </article>
  );
}

function VoiceViewOptions({ config, onUpdate }: { config: ComposerViewNodeConfig; onUpdate: (options: Record<string, unknown>) => void }) {
  const rows = [
    ['showOverlap', 'overlap shading'], ['showInactive', 'inactive voices'], ['showOnsets', 'onset marks'], ['showLabels', 'labels'],
  ] as const;
  return (
    <div className="composer-view-options nodrag">
      <b>REGISTER × SPECTRUM</b>
      {rows.map(([key, label]) => (
        <label key={key}><input type="checkbox" checked={config.options[key] !== false} onChange={(event) => onUpdate({ [key]: event.target.checked })} />{label}</label>
      ))}
      <small>Horizontal spread is estimated from voice family, pitch span, and brightness variance.</small>
    </div>
  );
}

function HistoryProjection({ state }: { state: MusicalPresentationState }) {
  return (
    <div className="canvas-list-projection history-projection">
      <div className="canvas-list-summary"><b>{state.history.motifRecurrenceCount}</b><span>motif recalls</span><b>{state.history.barsSinceMotifRecall.toFixed(1)}</b><span>bars since reference</span></div>
      <ul>{state.history.summary.map((item) => <li key={item}>{item}</li>)}</ul>
      <div className="canvas-trend-grid">
        <span>density trend <b>{signedPercent(state.history.densityTrend)}</b></span>
        <span>tension trend <b>{signedPercent(state.history.tensionTrend)}</b></span>
        <span>unresolved <b>{percent(state.history.unresolvedTension)}</b></span>
        <span>register persistence <b>{percent(state.history.registerPersistence)}</b></span>
      </div>
    </div>
  );
}

function ConstraintProjection({ plan, state }: { plan: CompositionPlan; state: MusicalPresentationState }) {
  const active = state.constraintEvaluations.filter((evaluation) => evaluation.active);
  return (
    <div className="canvas-list-projection constraint-projection">
      <div className="constraint-projection-summary"><strong>{active.filter((evaluation) => evaluation.status === 'satisfied').length}/{active.length}</strong><span>active boundaries clear</span></div>
      <div className="constraint-projection-list">
        {active.map((evaluation) => (
          <div key={evaluation.constraintId} className={`status-${evaluation.status}`}>
            <span>{plan.constraints.find((constraint) => constraint.id === evaluation.constraintId)?.label ?? evaluation.constraintId}<small>{evaluation.targetLabel}</small></span>
            <i><b style={{ width: `${evaluation.satisfaction * 100}%` }} /></i>
            <strong>{evaluation.currentValue === undefined ? evaluation.status : percent(evaluation.currentValue)}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function useProjectionDensity(): [React.RefObject<HTMLDivElement | null>, { width: number; height: number }, ComposerViewDensity] {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 500, height: 320 });
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const density: ComposerViewDensity = size.width < 380 || size.height < 240
    ? 'compact'
    : size.width > 680 && size.height > 420 ? 'detailed' : 'standard';
  return [ref, size, density];
}

function layoutToFlowNodes(layout: ComposerWorkspaceLayout): ComposerFlowNode[] {
  return layout.nodes.map(layoutNodeToFlowNode);
}

function layoutNodeToFlowNode(config: ComposerViewNodeConfig): ComposerFlowNode {
  return {
    id: config.id,
    type: 'composerView',
    position: { x: config.x, y: config.y },
    data: { config },
    style: { width: config.width, height: config.minimized ? 43 : config.height },
    draggable: !config.locked,
    dragHandle: '.composer-view-node-header',
  };
}

function flowNodesToLayout(nodes: ComposerFlowNode[], name: string): ComposerWorkspaceLayout {
  return {
    version: 'm8str0.composer-layout.v1',
    name,
    nodes: nodes.map((node) => {
      const config = node.data.config;
      const width = numericDimension(node.measured?.width ?? node.width ?? node.style?.width, config.width);
      const measuredHeight = numericDimension(node.measured?.height ?? node.height ?? node.style?.height, config.height);
      const height = config.minimized ? numericDimension(config.options.restoreHeight, config.height) : measuredHeight;
      return { ...config, x: node.position.x, y: node.position.y, width, height, options: { ...config.options } };
    }),
  };
}

function readLastLayout(): ComposerWorkspaceLayout {
  try {
    const parsed = JSON.parse(localStorage.getItem(LAST_LAYOUT_KEY) ?? 'null');
    if (isComposerWorkspaceLayout(parsed)) return parsed;
  } catch { /* use preset */ }
  return cloneComposerLayout(COMPOSER_LAYOUT_PRESETS[DEFAULT_COMPOSER_LAYOUT_NAME]!);
}

function readSavedLayouts(): Record<string, ComposerWorkspaceLayout> {
  try {
    const parsed = JSON.parse(localStorage.getItem(SAVED_LAYOUTS_KEY) ?? '{}') as Record<string, unknown>;
    return Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, ComposerWorkspaceLayout] => isComposerWorkspaceLayout(entry[1])));
  } catch { return {}; }
}

function numericDimension(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number.parseFloat(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function percent(value: number): string { return `${Math.round(value * 100)}%`; }
function signedPercent(value: number): string { const points = Math.round(value * 100); return `${points > 0 ? '+' : ''}${points}pp`; }
