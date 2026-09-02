import type {
  CadenceRates,
  CompositionPlan,
  CompositionVoice,
  MultiscalePhase,
  MusicalPresentationState,
  ScoreEvent,
} from '../types/composition';

export const PHASE_SCALES = ['form', 'section', 'phrase', 'bar', 'beat'] as const;

export type PhaseScale = (typeof PHASE_SCALES)[number];

export interface PhaseLaneDatum {
  scale: PhaseScale;
  phase: number;
  cadence: number;
  periodSeconds: number;
}

export interface PhaseBoundaryDatum {
  scale: PhaseScale;
  boundaries: number[];
}

export interface VoiceProjectionSample {
  voice: CompositionVoice;
  beat: number;
  lowRegister: number;
  highRegister: number;
  registerCenter: number;
  spectralCenter: number;
  /** Estimated from voice family, active pitch span, and brightness variance. */
  spectralSpread: number;
  occupancy: number;
  velocity: number;
  onsetActivity: number;
  articulation: number;
  continuity: number;
  active: boolean;
}

const VOICES: CompositionVoice[] = ['melody', 'pad', 'bass', 'pulse'];
const FALLBACK_REGISTER: Record<CompositionVoice, number> = {
  melody: 72,
  pad: 62,
  bass: 43,
  pulse: 35,
};

export function phaseLaneData(phase: MultiscalePhase, cadence: CadenceRates): PhaseLaneDatum[] {
  return PHASE_SCALES.map((scale) => ({
    scale,
    phase: clamp01(phase[scale]),
    cadence: Math.max(0, cadence[scale]),
    periodSeconds: cadence[scale] > 0 ? 1 / cadence[scale] : Number.POSITIVE_INFINITY,
  }));
}

export function phaseBoundaryData(plan: CompositionPlan): PhaseBoundaryDatum[] {
  const duration = plan.durationBeats;
  return [
    { scale: 'form', boundaries: [0, duration] },
    { scale: 'section', boundaries: uniqueSorted([...plan.sections.map((section) => section.startBeat), duration]) },
    { scale: 'phrase', boundaries: uniqueSorted([...plan.phrases.map((phrase) => phrase.startBeat), duration]) },
    { scale: 'bar', boundaries: Array.from({ length: plan.spec.bars + 1 }, (_, index) => index * plan.spec.beatsPerBar) },
    { scale: 'beat', boundaries: Array.from({ length: Math.floor(duration) + 1 }, (_, index) => index) },
  ];
}

export function voiceProjectionAtBeat(plan: CompositionPlan, beat: number): VoiceProjectionSample[] {
  return VOICES.map((voice) => projectVoice(
    voice,
    beat,
    plan.events.filter((event) => event.voice === voice),
    plan.spec.beatsPerBar,
  ));
}

export function voiceProjectionSeries(plan: CompositionPlan): Record<CompositionVoice, VoiceProjectionSample[]> {
  const byVoice = Object.fromEntries(VOICES.map((voice) => [voice, plan.events.filter((event) => event.voice === voice)])) as Record<CompositionVoice, ScoreEvent[]>;
  return Object.fromEntries(VOICES.map((voice) => [
    voice,
    plan.states.map((state) => projectVoice(voice, state.beat, byVoice[voice], plan.spec.beatsPerBar)),
  ])) as Record<CompositionVoice, VoiceProjectionSample[]>;
}

/** View-only register + estimated-spectral footprint intersection. */
export function orchestrationCongestion(samples: VoiceProjectionSample[]): number {
  const active = samples.filter((sample) => sample.active);
  if (active.length < 2) return 0;
  let weightedOverlap = 0;
  let pairs = 0;
  for (let left = 0; left < active.length; left += 1) {
    for (let right = left + 1; right < active.length; right += 1) {
      const a = active[left]!;
      const b = active[right]!;
      const registerOverlap = rangeOverlapRatio(a.lowRegister, a.highRegister, b.lowRegister, b.highRegister, 2);
      const brightnessOverlap = rangeOverlapRatio(
        a.spectralCenter - a.spectralSpread / 2,
        a.spectralCenter + a.spectralSpread / 2,
        b.spectralCenter - b.spectralSpread / 2,
        b.spectralCenter + b.spectralSpread / 2,
        0.04,
      );
      const occupancyWeight = Math.sqrt(a.occupancy * b.occupancy);
      weightedOverlap += registerOverlap * brightnessOverlap * occupancyWeight;
      pairs += 1;
    }
  }
  return clamp01(weightedOverlap / Math.max(1, pairs));
}

/**
 * A deliberately labelled projection of K into energy × spectrum. It uses only
 * constraints observable in this plane; it is not a replacement for the full
 * candidate constraint evaluator.
 */
export function projectedConstraintPressure(
  plan: CompositionPlan,
  state: MusicalPresentationState,
  energy: number,
  spectralWidth: number,
): number {
  const spectralCeiling = minimumMaximum(plan, 'spectralWidth', 0.92);
  const densityCeiling = minimumMaximum(plan, 'density', 0.88);
  const headroomFloor = maximumMinimum(plan, 'headroom', 0.18);
  const projectedDensity = clamp01(energy * 0.72 + spectralWidth * 0.28);
  const projectedHeadroom = clamp01(1 - energy * 0.56 - spectralWidth * 0.44);
  const spectralPressure = upperPressure(spectralWidth, spectralCeiling);
  const densityPressure = upperPressure(projectedDensity, densityCeiling);
  const headroomPressure = lowerPressure(projectedHeadroom, headroomFloor);
  const roleTarget = state.planes.structural.trajectoryRole === 'intensify'
    ? 0.72
    : state.planes.structural.trajectoryRole === 'resolve' ? 0.28 : 0.5;
  const goalRelativeStrain = Math.abs((energy * 0.62 + spectralWidth * 0.38) - roleTarget);
  return clamp01(
    Math.max(spectralPressure, densityPressure, headroomPressure) * 0.7
      + goalRelativeStrain * 0.3,
  );
}

function projectVoice(
  voice: CompositionVoice,
  beat: number,
  events: ScoreEvent[],
  beatsPerBar: number,
): VoiceProjectionSample {
  const activeEvents = events.filter((event) => event.startBeat <= beat + 0.0001 && event.startBeat + event.durationBeats > beat);
  const onsetWindow = Math.max(0.18, beatsPerBar / 16);
  const onsets = events.filter((event) => Math.abs(event.startBeat - beat) <= onsetWindow);
  const evidence = activeEvents.length > 0 ? activeEvents : onsets;
  const noteWeights = evidence.flatMap((event) => event.midiNotes.map((note) => ({ note, weight: Math.max(0.05, event.velocity) })));
  const totalNoteWeight = noteWeights.reduce((sum, item) => sum + item.weight, 0);
  const registerCenter = totalNoteWeight > 0
    ? noteWeights.reduce((sum, item) => sum + item.note * item.weight, 0) / totalNoteWeight
    : FALLBACK_REGISTER[voice];
  const lowRegister = noteWeights.length > 0 ? Math.min(...noteWeights.map((item) => item.note)) : registerCenter;
  const highRegister = noteWeights.length > 0 ? Math.max(...noteWeights.map((item) => item.note)) : registerCenter;
  const average = (selector: (event: ScoreEvent) => number, fallback: number) => evidence.length > 0
    ? evidence.reduce((sum, event) => sum + selector(event), 0) / evidence.length
    : fallback;
  const occupiedNotes = activeEvents.reduce((sum, event) => sum + Math.max(1, event.midiNotes.length), 0);
  const sustainedBeats = activeEvents.reduce((sum, event) => sum + Math.min(beatsPerBar, event.durationBeats), 0);
  const spectralCenter = clamp01(average((event) => event.brightness + (event.expression?.brightnessDrift ?? 0) * 0.16, 0.25));
  const brightnessVariance = evidence.length > 0
    ? Math.sqrt(evidence.reduce((sum, event) => sum + Math.pow(event.brightness - spectralCenter, 2), 0) / evidence.length)
    : 0;
  const voiceSpread = voice === 'pad' ? 0.3 : voice === 'pulse' ? 0.24 : voice === 'bass' ? 0.2 : 0.17;
  const pitchSpanContribution = clamp01((highRegister - lowRegister) / 36) * 0.18;
  return {
    voice,
    beat,
    lowRegister,
    highRegister,
    registerCenter,
    spectralCenter,
    spectralSpread: clamp01(voiceSpread + pitchSpanContribution + brightnessVariance * 0.35),
    occupancy: clamp01(occupiedNotes / (voice === 'pad' ? 5 : voice === 'pulse' ? 2 : 3)),
    velocity: clamp01(average((event) => event.velocity, 0)),
    onsetActivity: clamp01(onsets.length / (voice === 'pulse' ? 2 : 1)),
    articulation: clamp01(average((event) => event.expression?.articulation ?? 0.5, 0.35)),
    continuity: clamp01(sustainedBeats / Math.max(1, beatsPerBar)),
    active: activeEvents.length > 0,
  };
}

function minimumMaximum(plan: CompositionPlan, metric: string, fallback: number): number {
  const values = plan.constraints.filter((constraint) => constraint.metric === metric && constraint.max !== undefined).map((constraint) => constraint.max!);
  return values.length > 0 ? Math.min(...values) : fallback;
}

function maximumMinimum(plan: CompositionPlan, metric: string, fallback: number): number {
  const values = plan.constraints.filter((constraint) => constraint.metric === metric && constraint.min !== undefined).map((constraint) => constraint.min!);
  return values.length > 0 ? Math.max(...values) : fallback;
}

function upperPressure(value: number, boundary: number): number {
  const warningStart = Math.max(0, boundary - 0.18);
  return clamp01((value - warningStart) / Math.max(0.08, 1 - warningStart));
}

function lowerPressure(value: number, boundary: number): number {
  const warningEnd = Math.min(1, boundary + 0.18);
  return clamp01((warningEnd - value) / Math.max(0.08, warningEnd));
}

function uniqueSorted(values: number[]): number[] {
  return [...new Set(values.map((value) => Number(value.toFixed(6))))].sort((left, right) => left - right);
}

function rangeOverlapRatio(
  firstLow: number,
  firstHigh: number,
  secondLow: number,
  secondHigh: number,
  minimumExtent: number,
): number {
  const overlap = Math.max(0, Math.min(firstHigh, secondHigh) - Math.max(firstLow, secondLow) + minimumExtent);
  const firstExtent = Math.max(minimumExtent, firstHigh - firstLow + minimumExtent);
  const secondExtent = Math.max(minimumExtent, secondHigh - secondLow + minimumExtent);
  return clamp01(overlap / Math.min(firstExtent, secondExtent));
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}
