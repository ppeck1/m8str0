// ============================================================================
// COMPOSITION.TS — Serializable composition and CANON domain contracts
// ============================================================================

export type MusicalMode = 'major' | 'minor' | 'dorian';
export type CompositionStyle = 'cinematic' | 'pulse' | 'ambient' | 'nocturne';
export type TransformationKind = 'recall' | 'develop' | 'contrast';
export type CompositionVoice = 'melody' | 'bass' | 'pad' | 'pulse';

export interface CompositionSpec {
  id: string;
  title: string;
  seed: string;
  bpm: number;
  bars: number;
  beatsPerBar: number;
  tonic: string;
  mode: MusicalMode;
  style: CompositionStyle;
  goal: string;
  invariants: string[];
  form: string[];
  motif: number[];
  energyArc: number[];
}

export interface CanonMetrics {
  coherence: number;
  accessibleFutures: number;
  headroom: number;
  pressure: number;
  novelty: number;
}

export interface CandidateTransition {
  id: string;
  transformation: TransformationKind;
  label: string;
  description: string;
  score: number;
  metrics: CanonMetrics;
  corrections: string[];
  violations: string[];
  selected: boolean;
}

export interface CanonDecision {
  id: string;
  sectionIndex: number;
  sectionLabel: string;
  atBeat: number;
  trajectoryGoal: string;
  selectedCandidateId: string;
  candidates: CandidateTransition[];
}

export interface CompositionSection {
  id: string;
  label: string;
  startBeat: number;
  lengthBeats: number;
  transformation: TransformationKind;
  progression: number[];
  color: string;
}

export interface ScoreEvent {
  id: string;
  voice: CompositionVoice;
  sectionId: string;
  startBeat: number;
  durationBeats: number;
  midiNotes: number[];
  velocity: number;
  brightness: number;
}

export interface MultiscalePhase {
  beat: number;
  bar: number;
  phrase: number;
  section: number;
  form: number;
}

export interface MusicalStateSnapshot {
  beat: number;
  bar: number;
  sectionId: string;
  sectionLabel: string;
  chord: string;
  energy: number;
  density: number;
  spectralWidth: number;
  tension: number;
  motifSimilarity: number;
  metrics: CanonMetrics;
  phase: MultiscalePhase;
}

export interface CompositionPlan {
  schemaVersion: 'm8str0.plan.v1';
  id: string;
  generatedAt: string;
  spec: CompositionSpec;
  durationBeats: number;
  sections: CompositionSection[];
  events: ScoreEvent[];
  states: MusicalStateSnapshot[];
  decisions: CanonDecision[];
  overrides: Record<string, TransformationKind>;
}

export interface CompositionAttachment {
  schemaVersion: 'm8str0.composition.v1';
  spec: CompositionSpec;
  plan: CompositionPlan;
  overrides: Record<string, TransformationKind>;
}
