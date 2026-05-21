// ============================================================================
// NOTEUTILS.TS — Hz ↔ MIDI ↔ note name conversions
// ============================================================================

/** Chromatic note names using sharps */
export const CHROMATIC_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** Degrees (0-11) that are black keys on a piano */
export const BLACK_KEY_DEGREES = new Set([1, 3, 6, 8, 10]);

/** White-key degrees in order, each mapped to a white-key index 0..6 */
export const WHITE_KEY_DEGREES = [0, 2, 4, 5, 7, 9, 11]; // C D E F G A B

/**
 * Convert MIDI note number (e.g. 60 = C4, 69 = A4) to frequency in Hz.
 * Standard A4 = 440 Hz tuning.
 */
export function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Convert frequency in Hz to the nearest MIDI note number.
 * Returns -1 for frequencies below ~8 Hz (treated as rest/silent).
 */
export function hzToMidi(hz: number): number {
  if (hz < 8) return -1;
  return Math.round(69 + 12 * Math.log2(hz / 440));
}

/**
 * Convert MIDI note to human-readable name, e.g. 60 → "C4", 69 → "A4".
 * MIDI note → octave = floor(midi/12) − 1  (so C4=60 → octave 4).
 */
export function midiToNoteName(midi: number): string {
  if (midi < 0) return '—';
  const degree = midi % 12;
  const octave = Math.floor(midi / 12) - 1;
  return `${CHROMATIC_NAMES[degree]}${octave}`;
}

/**
 * Convert Hz to a note name string, e.g. 440 → "A4". Returns "—" for rests.
 */
export function hzToNoteName(hz: number): string {
  const midi = hzToMidi(hz);
  return midi < 0 ? '—' : midiToNoteName(midi);
}

/**
 * Return the MIDI note number for a given degree (0-11) and octave.
 * e.g. degree=0 (C), octave=4 → 60
 */
export function degreeOctaveToMidi(degree: number, octave: number): number {
  return (octave + 1) * 12 + degree;
}

/** Default 8-step C major pentatonic seed for new Sequencer nodes */
export const DEFAULT_SEQUENCER_STEPS: Record<string, number> = {
  step_0: midiToHz(60),  // C4  261.63
  step_1: midiToHz(62),  // D4  293.66
  step_2: midiToHz(64),  // E4  329.63
  step_3: midiToHz(67),  // G4  392.00
  step_4: midiToHz(69),  // A4  440.00
  step_5: midiToHz(67),  // G4  392.00
  step_6: midiToHz(64),  // E4  329.63
  step_7: midiToHz(60),  // C4  261.63
};
