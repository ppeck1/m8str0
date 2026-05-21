// ============================================================================
// TRANSPORT.TS — Transport and clock types
// ============================================================================

export interface LoopClock {
  isPlaying: boolean;
  currentBeat: number;        // 0 to loopBeats, wraps
  currentTime: number;        // AudioContext.currentTime
  bpm: number;
  loopBeats: number;
}

export interface TickEvent {
  beat: number;
  time: number;               // AudioContext.currentTime
  phase: number;              // 0–1 within bar
  barNumber: number;
}

export type QuantizeValue = '1/1' | '1/2' | '1/4' | '1/8' | '1/16' | 'free';
