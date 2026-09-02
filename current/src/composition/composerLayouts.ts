import type { ComposerViewNode, ComposerViewType, ComposerWorkspaceLayout } from '../types/composition';

export const DEFAULT_COMPOSER_LAYOUT_NAME = 'Analysis';
export const COMPOSER_VIEW_TYPES: ComposerViewType[] = [
  'transverse-body', 'phase', 'voice-orchestration', 'canon-metrics', 'coherence',
  'time-body-3d', 'state-terrain', 'side-2d', 'history', 'constraints',
];

export const COMPOSER_LAYOUT_PRESETS: Record<string, ComposerWorkspaceLayout> = {
  Analysis: layout('Analysis', [
    view('phase', 0, 0, 540, 370),
    view('transverse-body', 560, 0, 430, 370),
    view('voice-orchestration', 0, 390, 650, 390, { showOverlap: true, showInactive: true, showOnsets: true, showLabels: true }),
    view('canon-metrics', 670, 390, 320, 300),
  ]),
  Orchestration: layout('Orchestration', [
    view('voice-orchestration', 0, 0, 920, 560, { showOverlap: true, showInactive: true, showOnsets: true, showLabels: true }),
    view('time-body-3d', 940, 0, 900, 610),
    view('side-2d', 0, 580, 1180, 520),
  ]),
  'CANON Terrain': layout('CANON Terrain', [
    view('state-terrain', 0, 0, 980, 650),
    view('coherence', 1000, 0, 440, 330),
    view('canon-metrics', 1000, 350, 440, 300),
    view('history', 0, 670, 470, 310),
    view('constraints', 490, 670, 650, 360),
  ]),
  Compose: layout('Compose', [
    view('transverse-body', 0, 0, 400, 340),
    view('phase', 420, 0, 520, 340),
    view('canon-metrics', 960, 0, 320, 340),
    view('time-body-3d', 0, 360, 860, 550),
    view('constraints', 880, 360, 400, 400),
  ]),
};

export function cloneComposerLayout(layoutValue: ComposerWorkspaceLayout): ComposerWorkspaceLayout {
  return {
    ...layoutValue,
    nodes: layoutValue.nodes.map((node) => ({ ...node, options: { ...node.options } })),
  };
}

export function isComposerWorkspaceLayout(value: unknown): value is ComposerWorkspaceLayout {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<ComposerWorkspaceLayout>;
  return candidate.version === 'm8str0.composer-layout.v1'
    && typeof candidate.name === 'string'
    && Array.isArray(candidate.nodes)
    && candidate.nodes.every((node) => isComposerViewNode(node));
}

export function createComposerViewNode(
  viewType: ComposerViewType,
  index: number,
  width: number,
  height: number,
  options: Record<string, unknown> = {},
): ComposerViewNode {
  return view(viewType, 50 + index * 34, 50 + index * 28, width, height, options, `view-${viewType}-${index + 1}`);
}

function layout(name: string, nodes: ComposerViewNode[]): ComposerWorkspaceLayout {
  return { version: 'm8str0.composer-layout.v1', name, nodes };
}

function view(
  viewType: ComposerViewType,
  x: number,
  y: number,
  width: number,
  height: number,
  options: Record<string, unknown> = {},
  id = `view-${viewType}`,
): ComposerViewNode {
  return { id, viewType, x, y, width, height, options };
}

function isComposerViewNode(value: unknown): value is ComposerViewNode {
  if (!value || typeof value !== 'object') return false;
  const node = value as Partial<ComposerViewNode>;
  return typeof node.id === 'string'
    && COMPOSER_VIEW_TYPES.includes(node.viewType as ComposerViewType)
    && Number.isFinite(node.x)
    && Number.isFinite(node.y)
    && Number.isFinite(node.width)
    && Number.isFinite(node.height)
    && Boolean(node.options && typeof node.options === 'object');
}
