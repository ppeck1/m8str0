// ============================================================================
// TRANSPORT.STORE.TS — Playback state (BPM, loop position, play/stop)
// ============================================================================

import { create } from 'zustand';

interface TransportState {
  isPlaying:    boolean;
  currentBeat:  number;   // 0 to loopBeats, wraps
  currentTime:  number;   // AudioContext.currentTime snapshot
  bpm:          number;
  loopBeats:    number;
  // Actions
  setPlaying:   (p: boolean) => void;
  setCurrentBeat:(beat: number, time: number) => void;
  syncFromPatch:(bpm: number, loopBeats: number) => void;
}

export const useTransportStore = create<TransportState>()((set) => ({
  isPlaying:   false,
  currentBeat: 0,
  currentTime: 0,
  bpm:         96,
  loopBeats:   32,

  setPlaying: (p) => set({ isPlaying: p }),

  setCurrentBeat: (beat, time) => set({ currentBeat: beat, currentTime: time }),

  syncFromPatch: (bpm, loopBeats) => set({ bpm, loopBeats }),
}));
