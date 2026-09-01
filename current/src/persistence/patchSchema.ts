import type { PatchJSON } from '../types/patch';

/**
 * Validate the durable patch envelope and migrate legacy 1.0 patches to the
 * additive 1.1 shape. Node-specific params intentionally remain open because
 * the registry owns their schemas and older custom nodes must stay loadable.
 */
export function normalizePatch(input: unknown): PatchJSON {
  if (!isRecord(input)) throw new Error('Patch must be a JSON object.');
  if (input.version !== '1.0' && input.version !== '1.1') {
    throw new Error(`Unsupported patch version: ${String(input.version ?? 'missing')}`);
  }
  if (typeof input.id !== 'string' || typeof input.name !== 'string') {
    throw new Error('Patch is missing its id or name.');
  }
  if (!isRecord(input.transport) || !isRecord(input.nodes) || !Array.isArray(input.edges)) {
    throw new Error('Patch is missing transport, nodes, or edges.');
  }
  if (!isRecord(input.dock) || !isRecord(input.theme) || !isRecord(input.palettes)) {
    throw new Error('Patch is missing dock, theme, or palette data.');
  }

  const source = input as unknown as PatchJSON;
  const bpm = numberOr(source.transport.bpm, 96);
  const loopBeats = numberOr(source.transport.loopBeats, 32);
  const timeSignature = Array.isArray(source.transport.timeSignature)
    ? source.transport.timeSignature
    : [4, 4];

  return {
    ...source,
    version: '1.1',
    transport: {
      ...source.transport,
      bpm,
      loopBeats,
      maxBeats: numberOr(source.transport.maxBeats, Math.floor(600 * bpm / 60)),
      timeSignature: [numberOr(timeSignature[0], 4), numberOr(timeSignature[1], 4)],
      segments: Array.isArray(source.transport.segments) ? source.transport.segments : [],
      quantize: source.transport.quantize ?? '1/16',
    },
    dock: {
      ...source.dock,
      panels: Array.isArray(source.dock.panels) ? source.dock.panels : [],
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
