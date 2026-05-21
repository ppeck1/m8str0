// ============================================================================
// ENGINE.STORE.TS — Engine state read-back (audio/visual runtime metrics)
// ============================================================================

import { create } from 'zustand';
import type { EngineState, GovernorState } from '../types/engine';
import type { WebcamState } from '../engine/vision/WebcamManager';
import type { FaceState }   from '../engine/vision/FaceAnalyserEngine';

interface EngineStore extends EngineState {
  setRunning:      (running: boolean) => void;
  setAudioCtxState:(state: AudioContextState) => void;
  setGovernor:     (state: GovernorState, flipped: string[]) => void;
  setRMS:          (rms: number) => void;
  setCPU:          (load: number) => void;
  setWebcamState:  (state: WebcamState) => void;
  setFaceState:    (state: FaceState) => void;
}

export const useEngineStore = create<EngineStore>()((set) => ({
  isRunning:         false,
  audioContextState: 'suspended',
  governorState:     'normal',
  flippedEdgeIds:    [],
  rmsLevel:          0,
  cpuLoad:           0,
  sampleRate:        44100,
  webcamState:       'inactive' as WebcamState,
  faceState:         'idle'     as FaceState,

  setRunning:       (running)        => set({ isRunning: running }),
  setAudioCtxState: (state)          => set({ audioContextState: state }),
  setGovernor:      (state, flipped) => set({ governorState: state, flippedEdgeIds: flipped }),
  setRMS:           (rms)            => set({ rmsLevel: rms }),
  setCPU:           (load)           => set({ cpuLoad: load }),
  setWebcamState:   (state)          => set({ webcamState: state }),
  setFaceState:     (state)          => set({ faceState: state }),
}));
