// ============================================================================
// PATCH.STORE.TS — Canonical PatchJSON state + Immer mutations
// ============================================================================

import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { v4 as uuidv4 } from 'uuid';
import type { PatchJSON, NodeInstance, Edge, TransportConfig, ThemeVars, ParamValue } from '../types/patch';
import type { CompositionAttachment } from '../types/composition';

// ── Default theme ────────────────────────────────────────────────────────────
export const DEFAULT_THEME: ThemeVars = {
  '--bg':            '#0a0a0f',
  '--surface':       '#14141e',
  '--surface-2':     '#1e1e2e',
  '--accent-1':      '#7c5cbf',
  '--accent-2':      '#3fa7c7',
  '--node-audio':    '#ff8e53',
  '--node-control':  '#4a9eff',
  '--node-visual':   '#b794f6',
  '--node-input':    '#ffd93d',
  '--text':          '#e8e8f0',
  '--text-dim':      '#8888aa',
  '--border':        '#2a2a3e',
  '--warn':          '#ffa500',
  '--critical':      '#ff4444',
};

// ── Default transport ─────────────────────────────────────────────────────────
function makeDefaultTransport(): TransportConfig {
  const bpm = 96;
  return {
    bpm,
    loopBeats: 32,
    maxBeats: Math.floor(600 * bpm / 60),  // ≈960 beats @ 96bpm
    timeSignature: [4, 4],
    segments: [],
    quantize: '1/16',
  };
}

// ── Default patch — "Prismatic Flow" ─────────────────────────────────────────
//
// Demonstrates all major engine features in a coherent left-to-right layout:
//   LFO column (x=80) → Audio processing (x=320–740) → Outputs (x=960)
//   CV column drives both filter cutoff (audio.param) and visual uniforms.
//
// CV math: LFO amplitude=1 → raw output ±0.5 (formula: v*amp*0.5+offset)
//   Motion LFO (offset=0) × edge.gain=600 → ±300 Hz around filter base 800 Hz
//   Color LFO  (offset=0.5) → 0–1 range for hue cycling
//   Energy LFO (offset=0.5) → 0–1 range for expression energy
//
function makeDefaultPatch(): PatchJSON {
  const now = new Date().toISOString();

  // Node IDs with readable prefixes
  const lfoColorId   = `lfo-color-${uuidv4().slice(0, 6)}`;
  const lfoMotionId  = `lfo-motion-${uuidv4().slice(0, 6)}`;
  const lfoEnergyId  = `lfo-energy-${uuidv4().slice(0, 6)}`;
  const constDensId  = `const-dens-${uuidv4().slice(0, 6)}`;
  const oscMainId    = `osc-main-${uuidv4().slice(0, 6)}`;
  const filterMainId = `filter-main-${uuidv4().slice(0, 6)}`;
  const gainMainId   = `gain-main-${uuidv4().slice(0, 6)}`;
  const waveOutId    = `wave-out-${uuidv4().slice(0, 6)}`;
  const exprOutId    = `expr-out-${uuidv4().slice(0, 6)}`;
  const kaleidoOutId = `kaleido-out-${uuidv4().slice(0, 6)}`;
  const compOutId    = `comp-out-${uuidv4().slice(0, 6)}`;

  /** Shorthand edge constructor with sane defaults */
  const e = (
    fromNodeId: string, fromPortId: string,
    toNodeId: string,   toPortId: string,
    overrides: Partial<Edge> = {},
  ): Edge => ({
    id: uuidv4(),
    from: { nodeId: fromNodeId, portId: fromPortId },
    to:   { nodeId: toNodeId,   portId: toPortId   },
    enabled: true, gain: 1.0, polarity: 1, slewMs: 0, tags: [],
    ...overrides,
  });

  return {
    version: '1.1',
    id: uuidv4(),
    name: 'Prismatic Flow',
    createdAt: now,
    modifiedAt: now,
    transport: makeDefaultTransport(),

    nodes: {
      // ── LFO / CV column  (x = 80) ────────────────────────────────────────
      [lfoColorId]: {
        id: lfoColorId, type: 'LFO', label: 'Color LFO',
        params: { frequency: 0.12, shape: 'sine', amplitude: 1, offset: 0.5, phase: 0 },
        ui: { x: 80, y: 60, collapsed: false },
      },
      [lfoMotionId]: {
        id: lfoMotionId, type: 'LFO', label: 'Motion LFO',
        params: { frequency: 0.8, shape: 'triangle', amplitude: 1, offset: 0, phase: 0 },
        ui: { x: 80, y: 270, collapsed: false },
      },
      [lfoEnergyId]: {
        id: lfoEnergyId, type: 'LFO', label: 'Energy LFO',
        params: { frequency: 4, shape: 'sine', amplitude: 1, offset: 0.5, phase: 0 },
        ui: { x: 80, y: 480, collapsed: false },
      },
      [constDensId]: {
        id: constDensId, type: 'Constant', label: 'Density',
        params: { value: 0.65 },
        ui: { x: 80, y: 670, collapsed: false },
      },

      // ── Audio source column  (x = 320) ───────────────────────────────────
      [oscMainId]: {
        id: oscMainId, type: 'Oscillator', label: 'Main Osc',
        params: { frequency: 220, shape: 'sawtooth', detune: 0 },
        ui: { x: 320, y: 270, collapsed: false },
      },

      // ── Processing columns  (x = 540, 740) ───────────────────────────────
      [filterMainId]: {
        id: filterMainId, type: 'Filter', label: 'Resonant Filter',
        params: { filterType: 'lowpass', frequency: 800, Q: 3.5 },
        ui: { x: 540, y: 270, collapsed: false },
      },
      [gainMainId]: {
        id: gainMainId, type: 'Gain', label: 'Output Gain',
        params: { gain: 0.35 },
        ui: { x: 740, y: 270, collapsed: false },
      },

      // ── Output column  (x = 960) ─────────────────────────────────────────
      [waveOutId]: {
        id: waveOutId, type: 'WaveformOut', label: 'Waveform',
        params: { lineWidth: 2, gain: 1, fftSize: '2048', smoothing: 0.8 },
        ui: { x: 960, y: 60, collapsed: false },
      },
      [exprOutId]: {
        id: exprOutId, type: 'ExpressionOut', label: 'Expression',
        params: { resolution: 'medium', speed: 0.5, complexity: 0.6, decay: 0.97 },
        ui: { x: 960, y: 270, collapsed: false },
      },
      [kaleidoOutId]: {
        id: kaleidoOutId, type: 'KaleidoscopeOut', label: 'Kaleidoscope',
        params: { slices: 8, rotation: 0, zoom: 1.2 },
        ui: { x: 960, y: 490, collapsed: false },
      },
      [compOutId]: {
        id: compOutId, type: 'CompositeOut', label: 'Composite',
        params: { blend: 0.45, blendMode: 'overlay' },
        ui: { x: 960, y: 700, collapsed: false },
      },
    },

    edges: [
      // ── Audio signal chain ────────────────────────────────────────────────
      e(oscMainId,    'out_signal', filterMainId, 'in_signal'),
      e(filterMainId, 'out_signal', gainMainId,   'in_signal'),
      e(gainMainId,   'out_signal', waveOutId,    'in_signal'),

      // ── CV → audio.param: Motion LFO sweeps filter cutoff ────────────────
      // LFO out ±0.5 × gain 600 = ±300 Hz offset from base 800 Hz → 500–1100 Hz
      e(lfoMotionId, 'out_value', filterMainId, 'in_cutoff', { gain: 600, slewMs: 20 }),

      // ── CV → ExpressionOut visual uniforms ───────────────────────────────
      e(lfoColorId,  'out_value', exprOutId, 'in_color'  ),               // 0–1 hue cycle
      e(lfoMotionId, 'out_value', exprOutId, 'in_speed',   { gain: 0.6 }),// ±0.3 speed mod
      e(lfoEnergyId, 'out_value', exprOutId, 'in_energy' ),               // 0–1 energy pulse
      e(constDensId, 'out_value', exprOutId, 'in_density'),               // fixed 0.65

      // ── CV → KaleidoscopeOut: Color LFO spins the mirror ─────────────────
      // 0–1 range × gain 45 → 0–45° slow rotation
      e(lfoColorId, 'out_value', kaleidoOutId, 'in_rotation', { gain: 45 }),

      // ── Visual data flow (graph display; renderers read canvas directly) ──
      e(exprOutId, 'out_texture', kaleidoOutId, 'in_texture'  ),
      e(exprOutId, 'out_texture', compOutId,    'in_expression'),
    ],

    dock: { panels: [] },
    theme: DEFAULT_THEME,
    palettes: {
      waveform:   { mode: 'single',   colorA: '#ff8e53'              },
      expression: { mode: 'gradient', colorA: '#7c5cbf', colorB: '#3fa7c7' },
    },
  };
}

// ── Store interface ───────────────────────────────────────────────────────────
interface PatchStore {
  patch: PatchJSON;
  isDirty: boolean;

  // Node mutations
  addNode:    (node: NodeInstance) => void;
  removeNode: (nodeId: string) => void;
  setParam:   (nodeId: string, key: string, value: ParamValue) => void;
  moveNode:   (nodeId: string, x: number, y: number) => void;
  collapseNode:(nodeId: string, collapsed: boolean) => void;
  renameNode: (nodeId: string, label: string) => void;

  // Edge mutations
  addEdge:    (edge: Edge) => void;
  removeEdge: (edgeId: string) => void;
  setEdgeGain:(edgeId: string, gain: number) => void;
  flipPolarity:(edgeId: string) => void;
  enableEdge: (edgeId: string, enabled: boolean) => void;

  // Transport
  setTransport: (t: Partial<TransportConfig>) => void;

  // Composition
  setComposition: (composition: CompositionAttachment | undefined) => void;

  // Theme
  setThemeVar: (key: keyof ThemeVars, value: string) => void;

  // Patch lifecycle
  loadPatch:  (patch: PatchJSON) => void;
  newPatch:   () => void;
  markClean:  () => void;
  markDirty:  () => void;
  setPatchName:(name: string) => void;
}

export const usePatchStore = create<PatchStore>()(
  subscribeWithSelector(
    immer((set) => ({
      patch: makeDefaultPatch(),
      isDirty: false,

      // ── Node mutations ──────────────────────────────────────────────────
      addNode: (node) => set((s) => {
        s.patch.nodes[node.id] = node;
        s.patch.modifiedAt = new Date().toISOString();
        s.isDirty = true;
      }),

      removeNode: (nodeId) => set((s) => {
        delete s.patch.nodes[nodeId];
        s.patch.edges = s.patch.edges.filter(
          (e) => e.from.nodeId !== nodeId && e.to.nodeId !== nodeId
        );
        s.patch.modifiedAt = new Date().toISOString();
        s.isDirty = true;
      }),

      setParam: (nodeId, key, value) => set((s) => {
        if (s.patch.nodes[nodeId]) {
          s.patch.nodes[nodeId].params[key] = value;
          s.patch.modifiedAt = new Date().toISOString();
          s.isDirty = true;
        }
      }),

      moveNode: (nodeId, x, y) => set((s) => {
        if (s.patch.nodes[nodeId]) {
          s.patch.nodes[nodeId].ui.x = x;
          s.patch.nodes[nodeId].ui.y = y;
          // Don't mark dirty for position changes (they're saved lazily)
        }
      }),

      collapseNode: (nodeId, collapsed) => set((s) => {
        if (s.patch.nodes[nodeId]) {
          s.patch.nodes[nodeId].ui.collapsed = collapsed;
          s.isDirty = true;
        }
      }),

      renameNode: (nodeId, label) => set((s) => {
        if (s.patch.nodes[nodeId]) {
          s.patch.nodes[nodeId].label = label;
          s.isDirty = true;
        }
      }),

      // ── Edge mutations ───────────────────────────────────────────────────
      addEdge: (edge) => set((s) => {
        s.patch.edges.push(edge);
        s.patch.modifiedAt = new Date().toISOString();
        s.isDirty = true;
      }),

      removeEdge: (edgeId) => set((s) => {
        s.patch.edges = s.patch.edges.filter((e) => e.id !== edgeId);
        s.patch.modifiedAt = new Date().toISOString();
        s.isDirty = true;
      }),

      setEdgeGain: (edgeId, gain) => set((s) => {
        const edge = s.patch.edges.find((e) => e.id === edgeId);
        if (edge) { edge.gain = gain; s.isDirty = true; }
      }),

      flipPolarity: (edgeId) => set((s) => {
        const edge = s.patch.edges.find((e) => e.id === edgeId);
        if (edge) { edge.polarity = edge.polarity === 1 ? -1 : 1; s.isDirty = true; }
      }),

      enableEdge: (edgeId, enabled) => set((s) => {
        const edge = s.patch.edges.find((e) => e.id === edgeId);
        if (edge) { edge.enabled = enabled; s.isDirty = true; }
      }),

      // ── Transport ────────────────────────────────────────────────────────
      setTransport: (t) => set((s) => {
        Object.assign(s.patch.transport, t);
        // Enforce max beats cap
        const bpm = s.patch.transport.bpm;
        s.patch.transport.maxBeats = Math.floor(600 * bpm / 60);
        if (s.patch.transport.loopBeats > s.patch.transport.maxBeats) {
          s.patch.transport.loopBeats = s.patch.transport.maxBeats;
        }
        s.isDirty = true;
      }),

      // ── Composition ──────────────────────────────────────────────────────
      setComposition: (composition) => set((s) => {
        s.patch.version = '1.1';
        s.patch.composition = composition;
        s.patch.modifiedAt = new Date().toISOString();
        s.isDirty = true;
      }),

      // ── Theme ────────────────────────────────────────────────────────────
      setThemeVar: (key, value) => set((s) => {
        s.patch.theme[key] = value;
        s.isDirty = true;
      }),

      // ── Patch lifecycle ──────────────────────────────────────────────────
      loadPatch: (patch) => set((s) => {
        s.patch = patch;
        s.isDirty = false;
      }),

      newPatch: () => set((s) => {
        s.patch = makeDefaultPatch();
        s.isDirty = false;
      }),

      markClean: () => set((s) => { s.isDirty = false; }),
      markDirty: () => set((s) => { s.isDirty = true; }),

      setPatchName: (name) => set((s) => {
        s.patch.name = name;
        s.isDirty = true;
      }),
    }))
  )
);
