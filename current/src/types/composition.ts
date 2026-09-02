// ============================================================================
// COMPOSITION.TS — Serializable composition and CANON domain contracts
// ============================================================================

export type MusicalMode = 'major' | 'minor' | 'dorian';
export type CompositionStyle = 'cinematic' | 'pulse' | 'ambient' | 'nocturne';
export type TransformationKind = 'recall' | 'develop' | 'contrast';
export type CompositionVoice = 'melody' | 'bass' | 'pad' | 'pulse';
export type MusicalPlane = 'tonal' | 'temporal' | 'energetic' | 'spectral' | 'structural';
export type ConstraintScope = 'always' | 'climax' | 'final-section' | 'non-final';
export type ConstraintStatus = 'satisfied' | 'at-risk' | 'violated' | 'inactive';
export type InvariantKind = 'measurable' | 'structural';
export type InvariantStatus = 'satisfied' | 'at-risk' | 'violated' | 'inactive';
export type TrajectoryRole = 'intensify' | 'resolve' | 'develop';

export type TransformationOperation =
  | 'transpose'
  | 'invert'
  | 'fragment'
  | 'augment'
  | 'diminish'
  | 'reharmonize'
  | 'register-shift'
  | 'rhythmic-displacement'
  | 'density-expansion'
  | 'density-contraction'
  | 'spectral-opening'
  | 'spectral-closing'
  | 'motif-recall'
  | 'motif-fusion';

export type ConstraintMetric =
  | 'motifIdentity'
  | 'pulseLegibility'
  | 'tonalStability'
  | 'density'
  | 'spectralWidth'
  | 'headroom'
  | 'pressure'
  | 'formPosition'
  | 'tension'
  | 'rhythmicActivity';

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

export interface MusicalConstraint {
  id: string;
  label: string;
  description: string;
  metric: ConstraintMetric;
  sourceInvariantId?: string;
  plane: MusicalPlane;
  scope: ConstraintScope;
  min?: number;
  max?: number;
  target?: number;
  tolerance?: number;
  weight: number;
  hard: boolean;
}

export interface OperationalInvariant {
  id: string;
  label: string;
  description: string;
  kind: InvariantKind;
  plane: MusicalPlane;
  constraintIds: string[];
}

export interface ConstraintEvaluation {
  constraintId: string;
  status: ConstraintStatus;
  active: boolean;
  currentValue?: number;
  targetLabel: string;
  margin?: number;
  distance: number;
  satisfaction: number;
  hardViolation: boolean;
  correctionOpportunity?: string;
}

export interface InvariantEvaluation {
  invariantId: string;
  status: InvariantStatus;
  currentValue?: number;
  targetLabel?: string;
  margin?: number;
  relatedConstraintIds: string[];
  note: string;
}

export interface CoherenceComponents {
  phase: number;
  tonal: number;
  motif: number;
  energyDensity: number;
  spectral: number;
  structural: number;
}

export interface MismatchComponents {
  energyDensity: number;
  energySpectrum: number;
  tensionForm: number;
  motifNovelty: number;
  registerDensity: number;
  rhythmRole: number;
}

export interface CanonMetrics {
  coherence: number;
  coherenceComponents: CoherenceComponents;
  accessibleFutures: number;
  headroom: number;
  pressure: number;
  mismatchGradient: number;
  mismatchComponents: MismatchComponents;
  novelty: number;
}

export interface TonalPlaneState {
  chord: string;
  key: string;
  mode: MusicalMode;
  harmonicRegion: number;
  harmonicTension: number;
  tonalStability: number;
  register: number;
  motifPitchState: number[];
}

export interface TemporalPlaneState {
  beat: number;
  bar: number;
  phraseIndex: number;
  rhythmicDensity: number;
  rhythmicActivity: number;
  pulseLegibility: number;
  syncopation: number;
  cadenceStrength: number;
}

export interface EnergeticPlaneState {
  energy: number;
  density: number;
  articulationPressure: number;
}

export interface SpectralPlaneState {
  brightness: number;
  spectralWidth: number;
  harmonicLoad: number;
}

export interface StructuralPlaneState {
  motifIdentity: number;
  novelty: number;
  sectionId: string;
  sectionLabel: string;
  transformation: TransformationKind;
  operations: TransformationOperation[];
  formPosition: number;
  trajectoryRole: TrajectoryRole;
}

export interface MusicalPlanes {
  tonal: TonalPlaneState;
  temporal: TemporalPlaneState;
  energetic: EnergeticPlaneState;
  spectral: SpectralPlaneState;
  structural: StructuralPlaneState;
}

export interface MultiscalePhase {
  beat: number;
  bar: number;
  phrase: number;
  section: number;
  form: number;
}

/** Recurrence rate for each structural clock, expressed as cycles/second. */
export interface CadenceRates {
  beat: number;
  bar: number;
  phrase: number;
  section: number;
  form: number;
}

export interface MusicalHistorySummary {
  motifRecurrenceCount: number;
  barsSinceMotifRecall: number;
  harmonicRegions: number[];
  recentTransformations: TransformationKind[];
  transformationRun: number;
  densityTrend: number;
  tensionTrend: number;
  unresolvedTension: number;
  registerPersistence: number;
  rhythmicPatternPersistence: number;
  summary: string[];
}

export interface FutureStateNode {
  id: string;
  transformation: TransformationKind;
  variant: number;
  viable: boolean;
  hardViolationCount: number;
  diversityVector: number[];
}

export interface AccessibleFutureEstimate {
  total: number;
  viable: number;
  constrainedOut: number;
  diversity: number;
  score: number;
  nodes: FutureStateNode[];
}

export interface CanonMetricDeltas {
  coherence: number;
  accessibleFutures: number;
  headroom: number;
  pressure: number;
  mismatchGradient: number;
}

export interface CandidateTransition {
  id: string;
  transformation: TransformationKind;
  operations: TransformationOperation[];
  label: string;
  description: string;
  score: number;
  trajectoryFit: number;
  proposedState: MusicalPlanes;
  metrics: CanonMetrics;
  metricDeltas: CanonMetricDeltas;
  futureSpace: AccessibleFutureEstimate;
  constraintEvaluations: ConstraintEvaluation[];
  invariantEffects: InvariantEvaluation[];
  changed: string[];
  rationale: string[];
  corrections: string[];
  violations: string[];
  selected: boolean;
}

export interface CanonDecision {
  id: string;
  sectionIndex: number;
  sectionLabel: string;
  atBeat: number;
  trajectoryRole: TrajectoryRole;
  trajectoryGoal: string;
  history: MusicalHistorySummary;
  selectedCandidateId: string;
  candidates: CandidateTransition[];
}

export interface CompositionSection {
  id: string;
  label: string;
  startBeat: number;
  lengthBeats: number;
  transformation: TransformationKind;
  operations: TransformationOperation[];
  trajectoryRole: TrajectoryRole;
  progression: number[];
  /** Theme-independent identity used to select a fixed UI semantic style. */
  visualIndex: number;
}

export interface CompositionPhrase {
  id: string;
  index: number;
  startBeat: number;
  lengthBeats: number;
  startBar: number;
  barCount: number;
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
  /** Optional deterministic, history-coupled expression used to shape this event. */
  expression?: ExpressiveState;
}

/**
 * Slowly evolving performance state. Signed drift channels remain in [-1, 1];
 * articulation and historyInfluence are normalized. This is expressive memory,
 * not an additional CANON metric.
 */
export interface ExpressiveState {
  velocityDrift: number;
  timingDrift: number;
  articulation: number;
  brightnessDrift: number;
  densityDrift: number;
  historyInfluence: number;
}

export interface MusicalStateSnapshot {
  beat: number;
  bar: number;
  sectionId: string;
  sectionLabel: string;
  chord: string;
  /** Compatibility/readout projections; the nested planes are authoritative. */
  energy: number;
  density: number;
  spectralWidth: number;
  tension: number;
  motifSimilarity: number;
  planes: MusicalPlanes;
  metrics: CanonMetrics;
  phase: MultiscalePhase;
  cadence: CadenceRates;
  history: MusicalHistorySummary;
  constraintEvaluations: ConstraintEvaluation[];
  invariantEvaluations: InvariantEvaluation[];
}

export interface PresentationInterpolation {
  fromBeat: number;
  toBeat: number;
  mix: number;
}

/** Display/runtime projection interpolated from immutable canonical snapshots. */
export interface MusicalPresentationState extends MusicalStateSnapshot {
  presentation: PresentationInterpolation;
}

export interface ProjectionObservability {
  id: 'score' | 'midi' | 'waveform' | 'spectrum' | 'canon-state';
  label: string;
  preserves: string[];
  obscures: string[];
  lossEstimate?: number;
  caveat: string;
}

export interface CompositionPlan {
  schemaVersion: 'm8str0.plan.v1' | 'm8str0.plan.v2';
  id: string;
  generatedAt: string;
  spec: CompositionSpec;
  durationBeats: number;
  sections: CompositionSection[];
  phrases: CompositionPhrase[];
  constraints: MusicalConstraint[];
  invariants: OperationalInvariant[];
  observability: ProjectionObservability[];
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

export type ComposerViewType =
  | 'transverse-body'
  | 'phase'
  | 'voice-orchestration'
  | 'canon-metrics'
  | 'coherence'
  | 'time-body-3d'
  | 'state-terrain'
  | 'side-2d'
  | 'history'
  | 'constraints';

/** A projection node observes composition state; it never participates in audio/CV execution. */
export interface ComposerViewNode {
  id: string;
  viewType: ComposerViewType;
  x: number;
  y: number;
  width: number;
  height: number;
  title?: string;
  options: Record<string, unknown>;
  minimized?: boolean;
  locked?: boolean;
}

export interface ComposerWorkspaceLayout {
  version: 'm8str0.composer-layout.v1';
  name: string;
  nodes: ComposerViewNode[];
}
