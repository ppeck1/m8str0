// ============================================================================
// ENGINE.TS — Audio/Visual engine state types
// ============================================================================

export type GovernorState = 'normal' | 'contain' | 'flip';

export interface EngineState {
  isRunning: boolean;
  audioContextState: AudioContextState;
  governorState: GovernorState;
  flippedEdgeIds: string[];
  rmsLevel: number;            // 0–1, current RMS
  cpuLoad: number;             // 0–1, estimated
  sampleRate: number;
  webcamState: string;         // WebcamState — 'inactive'|'requesting'|'active'|'denied'|'error'
  faceState: string;           // FaceState   — 'idle'|'loading'|'ready'|'running'|'error'
}

export interface PortBusEntry {
  nodeId: string;
  portId: string;
  value: number | Float32Array | AudioNode | AnalyserNode | null;
  kind: string;
  timestamp: number;
}

export type PortBus = Map<string, PortBusEntry>; // key: `${nodeId}:${portId}`
