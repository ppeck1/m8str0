import type { CompositionPlan, CompositionVoice, ScoreEvent } from '../types/composition';

const TICKS_PER_BEAT = 480;
const VOICE_ORDER: CompositionVoice[] = ['melody', 'bass', 'pad', 'pulse'];
const PROGRAMS: Record<CompositionVoice, number> = {
  melody: 81,
  bass: 38,
  pad: 89,
  pulse: 11,
};

export interface CompositionExportResult {
  jsonFileName: string;
  midiFileName: string;
  trackCount: number;
  noteCount: number;
}

/** Download the complete governed plan plus a standard multi-track MIDI file. */
export function exportCompositionBundle(plan: CompositionPlan): CompositionExportResult {
  const stem = sanitizeFileStem(plan.spec.title || 'm8str0_composition');
  const jsonFileName = `${stem}.m8composition.json`;
  const midiFileName = `${stem}.mid`;

  downloadBlob(jsonFileName, new Blob([JSON.stringify(plan, null, 2)], { type: 'application/json' }));
  downloadBlob(midiFileName, new Blob([buildCompositionMidi(plan)], { type: 'audio/midi' }));

  return {
    jsonFileName,
    midiFileName,
    trackCount: VOICE_ORDER.filter((voice) => plan.events.some((event) => event.voice === voice)).length,
    noteCount: plan.events.reduce((sum, event) => sum + event.midiNotes.length, 0),
  };
}

export function buildCompositionMidi(plan: CompositionPlan): Uint8Array {
  const voices = VOICE_ORDER.filter((voice) => plan.events.some((event) => event.voice === voice));
  const tracks = [
    buildTempoTrack(plan),
    ...voices.map((voice, index) => buildVoiceTrack(plan, voice, index)),
  ];

  return concatBytes([
    ascii('MThd'),
    uint32(6),
    uint16(1),
    uint16(tracks.length),
    uint16(TICKS_PER_BEAT),
    ...tracks,
  ]);
}

function buildTempoTrack(plan: CompositionPlan): Uint8Array {
  const microsPerQuarter = Math.round(60_000_000 / plan.spec.bpm);
  const title = encodeText(plan.spec.title).slice(0, 120);
  const body = concatBytes([
    vlq(0), bytes([0xff, 0x03, title.length, ...title]),
    vlq(0), bytes([0xff, 0x51, 0x03, (microsPerQuarter >> 16) & 0xff, (microsPerQuarter >> 8) & 0xff, microsPerQuarter & 0xff]),
    vlq(0), bytes([0xff, 0x58, 0x04, plan.spec.beatsPerBar & 0xff, 2, 24, 8]),
    vlq(0), bytes([0xff, 0x2f, 0x00]),
  ]);
  return midiTrack(body);
}

function buildVoiceTrack(plan: CompositionPlan, voice: CompositionVoice, voiceIndex: number): Uint8Array {
  const channel = voiceIndex % 16;
  const name = encodeText(`${plan.spec.title} · ${voice}`).slice(0, 120);
  const events: MidiEvent[] = [
    { tick: 0, order: 0, data: [0xff, 0x03, name.length, ...name] },
    { tick: 0, order: 0, data: [0xc0 | channel, PROGRAMS[voice]] },
  ];

  for (const event of plan.events.filter((entry) => entry.voice === voice)) {
    appendScoreEvent(events, event, channel);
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

interface MidiEvent { tick: number; order: number; data: number[] }

function appendScoreEvent(events: MidiEvent[], event: ScoreEvent, channel: number): void {
  const start = Math.max(0, Math.round(event.startBeat * TICKS_PER_BEAT));
  const end = Math.max(start + 1, Math.round((event.startBeat + event.durationBeats) * TICKS_PER_BEAT));
  const velocity = Math.max(1, Math.min(127, Math.round(event.velocity * 110)));

  for (const value of event.midiNotes) {
    const note = Math.max(0, Math.min(127, Math.round(value)));
    events.push({ tick: start, order: 2, data: [0x90 | channel, note, velocity] });
    events.push({ tick: end, order: 1, data: [0x80 | channel, note, 0] });
  }
}

function midiTrack(body: Uint8Array): Uint8Array {
  return concatBytes([ascii('MTrk'), uint32(body.length), body]);
}

function vlq(value: number): Uint8Array {
  let buffer = value & 0x7f;
  let remaining = value >> 7;
  while (remaining > 0) {
    buffer = (buffer << 8) | ((remaining & 0x7f) | 0x80);
    remaining >>= 7;
  }

  const output: number[] = [];
  while (true) {
    output.push(buffer & 0xff);
    if (buffer & 0x80) buffer >>= 8;
    else break;
  }
  return bytes(output);
}

function downloadBlob(fileName: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

function sanitizeFileStem(value: string): string {
  return value.trim().replace(/[^a-z0-9_-]+/gi, '_').replace(/^_+|_+$/g, '').toLowerCase() || 'm8str0_composition';
}

function encodeText(value: string): number[] { return Array.from(new TextEncoder().encode(value)); }
function uint16(value: number): Uint8Array { return bytes([(value >> 8) & 0xff, value & 0xff]); }
function uint32(value: number): Uint8Array { return bytes([(value >> 24) & 0xff, (value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff]); }
function ascii(value: string): Uint8Array { return bytes(Array.from(value).map((char) => char.charCodeAt(0))); }
function bytes(values: number[]): Uint8Array { return new Uint8Array(values); }

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const output = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }
  return output;
}
