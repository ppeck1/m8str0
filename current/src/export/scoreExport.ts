import type { Edge, NodeInstance, PatchJSON } from '../types/patch';
import { hzToMidi, hzToNoteName } from '../utils/noteUtils';

const MIDI_TICKS_PER_BEAT = 480;

export interface ScoreNote {
  stepIndex: number;
  startBeat: number;
  durationBeats: number;
  frequencyHz: number;
  midi: number | null;
  noteName: string;
  rest: boolean;
}

export interface ScoreVoice {
  id: string;
  label: string;
  sequencerId: string;
  oscillatorId: string;
  mode: string;
  rate: number;
  activeSteps: number;
  notes: ScoreNote[];
}

export interface M8str0ScoreExport {
  schemaVersion: 'm8str0.score.v1';
  exportedAt: string;
  sourcePatch: {
    id: string;
    name: string;
    version: string;
  };
  transport: {
    bpm: number;
    beatsPerBar: number;
    beatUnit: number;
    loopBeats: number;
    bars: number;
    durationSeconds: number;
  };
  capabilities: {
    scoreJson: boolean;
    midi: boolean;
    masterWavCapture: 'real_time';
    runtimeAudioConversion: 'external';
  };
  voices: ScoreVoice[];
  warnings: string[];
}

export function buildScoreExport(patch: PatchJSON): M8str0ScoreExport {
  const [beatsPerBar, beatUnit] = patch.transport.timeSignature;
  const loopBeats = patch.transport.loopBeats;
  const warnings: string[] = [];
  const voices = compileVoices(patch, warnings);

  return {
    schemaVersion: 'm8str0.score.v1',
    exportedAt: new Date().toISOString(),
    sourcePatch: {
      id: patch.id,
      name: patch.name,
      version: patch.version,
    },
    transport: {
      bpm: patch.transport.bpm,
      beatsPerBar,
      beatUnit,
      loopBeats,
      bars: loopBeats / beatsPerBar,
      durationSeconds: loopBeats * 60 / patch.transport.bpm,
    },
    capabilities: {
      scoreJson: true,
      midi: true,
      masterWavCapture: 'real_time',
      runtimeAudioConversion: 'external',
    },
    voices,
    warnings,
  };
}

export function exportScoreBundle(patch: PatchJSON): M8str0ScoreExport {
  const score = buildScoreExport(patch);
  const stem = sanitizeFileStem(patch.name || 'm8str0_patch');

  downloadBlob(
    `${stem}.m8score.json`,
    new Blob([JSON.stringify(score, null, 2)], { type: 'application/json' }),
  );
  downloadBlob(
    `${stem}.mid`,
    new Blob([buildMidiFile(score)], { type: 'audio/midi' }),
  );

  return score;
}

function compileVoices(patch: PatchJSON, warnings: string[]): ScoreVoice[] {
  const pitchEdges = patch.edges.filter((edge) => isDirectPitchEdge(edge, patch));
  const voices: ScoreVoice[] = [];
  const scoredSequencers = new Set<string>();

  for (const edge of pitchEdges) {
    const sequencer = patch.nodes[edge.from.nodeId];
    const oscillator = patch.nodes[edge.to.nodeId];
    if (!sequencer || !oscillator) continue;
    scoredSequencers.add(sequencer.id);
    voices.push(compileSequencerVoice(sequencer, oscillator, patch.transport.loopBeats));
  }

  const sequencers = Object.values(patch.nodes).filter((node) => node.type === 'Sequencer');
  for (const sequencer of sequencers) {
    if (!scoredSequencers.has(sequencer.id)) {
      warnings.push(`Sequencer "${nodeLabel(sequencer)}" is not directly wired to an Oscillator frequency input; it was not exported as a score voice.`);
    }
  }

  const nonDirectPitchEdges = patch.edges.filter((edge) => {
    const target = patch.nodes[edge.to.nodeId];
    return edge.enabled && target?.type === 'Oscillator' && edge.to.portId === 'in_freq' && !isDirectPitchEdge(edge, patch);
  });
  for (const edge of nonDirectPitchEdges) {
    const source = patch.nodes[edge.from.nodeId];
    const target = patch.nodes[edge.to.nodeId];
    warnings.push(`Pitch modulation ${source ? nodeLabel(source) : edge.from.nodeId} -> ${target ? nodeLabel(target) : edge.to.nodeId} is not score-compiled; use a direct Sequencer pitch edge for deterministic MIDI.`);
  }

  if (voices.length === 0) {
    warnings.push('No direct Sequencer-to-Oscillator pitch voices found; MIDI export will contain only tempo metadata.');
  }

  return voices;
}

function compileSequencerVoice(sequencer: NodeInstance, oscillator: NodeInstance, loopBeats: number): ScoreVoice {
  const steps = clampInt(Number(sequencer.params.steps ?? 8), 1, 32);
  const activeSteps = clampInt(Number(sequencer.params.length ?? steps), 1, steps);
  const rate = Math.max(0.01, Number(sequencer.params.rate ?? 2));
  const mode = String(sequencer.params.mode ?? 'forward');
  const durationBeats = 1 / rate;
  const totalNotes = Math.ceil(loopBeats * rate - 0.000001);
  const notes: ScoreNote[] = [];

  for (let i = 0; i < totalNotes; i++) {
    const startBeat = roundBeat(i * durationBeats);
    if (startBeat >= loopBeats) break;
    const stepIndex = resolveStepIndex(i, activeSteps, mode);
    const frequencyHz = Number(sequencer.params[`step_${stepIndex}`] ?? 0);
    const midi = hzToMidi(frequencyHz);
    const rest = midi < 0;

    notes.push({
      stepIndex,
      startBeat,
      durationBeats: roundBeat(Math.min(durationBeats, loopBeats - startBeat)),
      frequencyHz: roundNumber(frequencyHz),
      midi: rest ? null : midi,
      noteName: rest ? 'rest' : hzToNoteName(frequencyHz),
      rest,
    });
  }

  return {
    id: `${sequencer.id}__${oscillator.id}`,
    label: `${nodeLabel(sequencer)} -> ${nodeLabel(oscillator)}`,
    sequencerId: sequencer.id,
    oscillatorId: oscillator.id,
    mode,
    rate,
    activeSteps,
    notes,
  };
}

function isDirectPitchEdge(edge: Edge, patch: PatchJSON): boolean {
  const source = patch.nodes[edge.from.nodeId];
  const target = patch.nodes[edge.to.nodeId];
  return Boolean(
    edge.enabled &&
    source?.type === 'Sequencer' &&
    target?.type === 'Oscillator' &&
    edge.from.portId === 'out_value' &&
    edge.to.portId === 'in_freq',
  );
}

function resolveStepIndex(stepInt: number, length: number, mode: string): number {
  switch (mode) {
    case 'reverse':
      return (length - 1) - (stepInt % length);
    case 'pingpong': {
      const period = length <= 1 ? 1 : length * 2 - 2;
      const pos = stepInt % period;
      return pos < length ? pos : period - pos;
    }
    case 'random': {
      const hash = (stepInt * 1664525 + 1013904223) >>> 0;
      return hash % length;
    }
    default:
      return stepInt % length;
  }
}

function buildMidiFile(score: M8str0ScoreExport): Uint8Array {
  const tracks = [
    buildTempoTrack(score),
    ...score.voices.map((voice, index) => buildVoiceTrack(voice, index)),
  ];
  return concatBytes([
    ascii('MThd'),
    uint32(6),
    uint16(1),
    uint16(tracks.length),
    uint16(MIDI_TICKS_PER_BEAT),
    ...tracks,
  ]);
}

function buildTempoTrack(score: M8str0ScoreExport): Uint8Array {
  const microsPerQuarter = Math.round(60000000 / score.transport.bpm);
  const beatsPerBar = score.transport.beatsPerBar;
  const denominatorPower = Math.round(Math.log2(score.transport.beatUnit));
  const body = concatBytes([
    vlq(0), bytes([0xff, 0x03]), textMeta('M8str0 score'),
    vlq(0), bytes([0xff, 0x51, 0x03, (microsPerQuarter >> 16) & 0xff, (microsPerQuarter >> 8) & 0xff, microsPerQuarter & 0xff]),
    vlq(0), bytes([0xff, 0x58, 0x04, beatsPerBar & 0xff, denominatorPower & 0xff, 24, 8]),
    vlq(0), bytes([0xff, 0x2f, 0x00]),
  ]);
  return midiTrack(body);
}

function buildVoiceTrack(voice: ScoreVoice, voiceIndex: number): Uint8Array {
  const channel = voiceIndex % 16;
  const events: { tick: number; order: number; data: number[] }[] = [
    { tick: 0, order: 0, data: Array.from(concatBytes([bytes([0xff, 0x03]), textMeta(voice.label)])) },
    { tick: 0, order: 1, data: [0xc0 | channel, 88] },
  ];

  for (const note of voice.notes) {
    if (note.rest || note.midi === null) continue;
    const midi = Math.max(0, Math.min(127, note.midi));
    const start = Math.round(note.startBeat * MIDI_TICKS_PER_BEAT);
    const end = Math.max(start + 1, Math.round((note.startBeat + note.durationBeats) * MIDI_TICKS_PER_BEAT));
    events.push({ tick: start, order: 2, data: [0x90 | channel, midi, 76] });
    events.push({ tick: end, order: 1, data: [0x80 | channel, midi, 0] });
  }

  events.sort((a, b) => a.tick - b.tick || a.order - b.order);
  const chunks: Uint8Array[] = [];
  let lastTick = 0;
  for (const event of events) {
    chunks.push(vlq(event.tick - lastTick), bytes(event.data));
    lastTick = event.tick;
  }
  chunks.push(vlq(0), bytes([0xff, 0x2f, 0x00]));
  return midiTrack(concatBytes(chunks));
}

function midiTrack(body: Uint8Array): Uint8Array {
  return concatBytes([ascii('MTrk'), uint32(body.length), body]);
}

function textMeta(value: string): Uint8Array {
  const encoded = encodeText(value);
  return bytes([encoded.length, ...encoded]);
}

function encodeText(value: string): number[] {
  return Array.from(new TextEncoder().encode(value));
}

function vlq(value: number): Uint8Array {
  let buffer = value & 0x7f;
  let remaining = value >> 7;
  while (remaining > 0) {
    buffer <<= 8;
    buffer |= ((remaining & 0x7f) | 0x80);
    remaining >>= 7;
  }

  const out: number[] = [];
  while (true) {
    out.push(buffer & 0xff);
    if (buffer & 0x80) buffer >>= 8;
    else break;
  }
  return bytes(out);
}

function uint16(value: number): Uint8Array {
  return bytes([(value >> 8) & 0xff, value & 0xff]);
}

function uint32(value: number): Uint8Array {
  return bytes([(value >> 24) & 0xff, (value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff]);
}

function ascii(value: string): Uint8Array {
  return bytes(Array.from(value).map((char) => char.charCodeAt(0)));
}

function bytes(values: number[]): Uint8Array {
  return new Uint8Array(values);
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }
  return output;
}

function downloadBlob(fileName: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

function nodeLabel(node: NodeInstance): string {
  return node.label || node.type;
}

function sanitizeFileStem(value: string): string {
  return value.trim().replace(/[^a-z0-9_-]+/gi, '_').replace(/^_+|_+$/g, '').toLowerCase() || 'm8str0_patch';
}

function clampInt(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function roundBeat(value: number): number {
  return Math.round(value * 1000000) / 1000000;
}

function roundNumber(value: number): number {
  return Math.round(value * 1000) / 1000;
}
