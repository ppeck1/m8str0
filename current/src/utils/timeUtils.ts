// ============================================================================
// TIMEUTILS.TS — Beat-to-seconds, BPM math
// ============================================================================

export function beatsToSeconds(beats: number, bpm: number): number {
  return (beats / bpm) * 60;
}

export function secondsToBeats(seconds: number, bpm: number): number {
  return (seconds * bpm) / 60;
}

export function bpmToMs(bpm: number): number {
  return 60_000 / bpm;
}

export function formatBeat(beat: number, timeSignature: [number, number] = [4, 4]): string {
  const [num] = timeSignature;
  const bar  = Math.floor(beat / num) + 1;
  const step = Math.floor(beat % num) + 1;
  const sub  = Math.round((beat % 1) * 10);
  return `${bar}:${step}.${sub}`;
}

export function formatSeconds(s: number): string {
  const m  = Math.floor(s / 60);
  const ss = (s % 60).toFixed(1);
  return `${m}:${ss.padStart(4, '0')}`;
}

export function computeMaxBeats(bpm: number): number {
  return Math.floor(600 * bpm / 60);
}
