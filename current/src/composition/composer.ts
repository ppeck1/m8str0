import {
  buildOperationalModel,
  evaluateConstraintSet,
  evaluateInvariants,
  projectionObservability,
  type ConstraintContext,
  type ConstraintValues,
} from './constraintModel';
import type {
  AccessibleFutureEstimate,
  CadenceRates,
  CandidateTransition,
  CanonDecision,
  CanonMetrics,
  CoherenceComponents,
  CompositionPhrase,
  CompositionPlan,
  CompositionSection,
  CompositionSpec,
  ConstraintEvaluation,
  ExpressiveState,
  InvariantEvaluation,
  MismatchComponents,
  MultiscalePhase,
  MusicalConstraint,
  MusicalHistorySummary,
  MusicalMode,
  MusicalPlanes,
  MusicalPresentationState,
  MusicalStateSnapshot,
  OperationalInvariant,
  ScoreEvent,
  TrajectoryRole,
  TransformationKind,
  TransformationOperation,
} from '../types/composition';

const TONIC_PC: Record<string, number> = {
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5,
  'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11,
};

const MODE_INTERVALS: Record<MusicalMode, number[]> = {
  major:  [0, 2, 4, 5, 7, 9, 11],
  minor:  [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
};

const PROGRESSIONS: Record<CompositionSpec['style'], number[][]> = {
  cinematic: [[0, 5, 2, 6], [0, 3, 5, 4], [5, 3, 0, 4], [3, 4, 5, 4]],
  pulse:     [[0, 5, 2, 6], [0, 6, 5, 6], [3, 0, 5, 6], [5, 6, 0, 4]],
  ambient:   [[0, 3, 4, 3], [0, 2, 5, 3], [3, 0, 4, 5], [0, 4, 3, 0]],
  nocturne:  [[0, 5, 3, 4], [0, 2, 5, 4], [3, 0, 6, 4], [5, 3, 4, 0]],
};

const TRANSFORM_LABELS: Record<TransformationKind, { label: string; description: string }> = {
  recall: {
    label: 'Recover identity',
    description: 'Return close to the established motif and harmonic reference.',
  },
  develop: {
    label: 'Develop the idea',
    description: 'Reshape the existing material while keeping a traceable lineage.',
  },
  contrast: {
    label: 'Open a contrast',
    description: 'Change contour, region, register, or spectral posture to widen the trajectory.',
  },
};

interface DecisionMemory {
  current: MusicalPlanes;
  transformations: TransformationKind[];
  harmonicRegions: number[];
  densityHistory: number[];
  tensionHistory: number[];
  registerHistory: number[];
  rhythmHistory: number[];
  motifRecurrenceCount: number;
  lastRecallSection: number;
}

interface EvaluationResult {
  metrics: CanonMetrics;
  trajectoryFit: number;
  constraintEvaluations: ConstraintEvaluation[];
  invariantEvaluations: InvariantEvaluation[];
  constraintSatisfaction: number;
  hardViolationCount: number;
}

interface EvaluationContext extends ConstraintContext {
  sectionIndex: number;
  sectionCount: number;
  targetEnergy: number;
  history: MusicalHistorySummary;
}

export function generateComposition(
  rawSpec: CompositionSpec,
  overrides: Record<string, TransformationKind> = {},
): CompositionPlan {
  const spec = normalizeSpec(rawSpec);
  const { invariants, constraints } = buildOperationalModel(spec);
  const sectionBarCounts = distributeBars(spec.bars, spec.form.length);
  const phrases = buildPhrases(spec);
  const sections: CompositionSection[] = [];
  const decisions: CanonDecision[] = [];
  const sectionTargets: MusicalPlanes[] = [];
  let startBeat = 0;
  let memory = initialMemory(spec);

  for (let sectionIndex = 0; sectionIndex < spec.form.length; sectionIndex++) {
    const label = spec.form[sectionIndex] ?? `S${sectionIndex + 1}`;
    const sectionBars = sectionBarCounts[sectionIndex] ?? 1;
    const role = trajectoryRole(label, sectionIndex, spec.form.length);
    let transformation: TransformationKind = 'recall';
    let operations = operationsFor(transformation, sectionIndex, spec.energyArc[sectionIndex] ?? 0.5, memory.current.energetic.energy, 0);
    let target = projectCandidateState(spec, sectionIndex, transformation, operations, memory.current, 0);

    if (sectionIndex > 0) {
      const decision = buildDecision(spec, sectionIndex, startBeat, memory, constraints, invariants, overrides);
      decisions.push(decision);
      const selected = decision.candidates.find((candidate) => candidate.id === decision.selectedCandidateId)
        ?? decision.candidates[0]!;
      transformation = selected.transformation;
      operations = [...selected.operations];
      target = selected.proposedState;
    }

    const section: CompositionSection = {
      id: `section-${sectionIndex}`,
      label,
      startBeat,
      lengthBeats: sectionBars * spec.beatsPerBar,
      transformation,
      operations,
      trajectoryRole: role,
      progression: progressionFor(spec, sectionIndex, transformation),
      visualIndex: sectionIndex % 6,
    };
    sections.push(section);
    sectionTargets.push({
      ...target,
      structural: {
        ...target.structural,
        sectionId: section.id,
        sectionLabel: label,
        trajectoryRole: role,
      },
    });
    memory = advanceMemory(memory, sectionTargets[sectionTargets.length - 1]!, transformation, sectionIndex);
    startBeat += section.lengthBeats;
  }

  const durationBeats = spec.bars * spec.beatsPerBar;
  const states = buildStateTrajectory(spec, sections, sectionTargets, phrases, decisions, constraints, invariants);
  const events = buildEvents(spec, sections, states);
  for (const event of events) {
    event.durationBeats = Math.max(0.01, Math.min(event.durationBeats, durationBeats - event.startBeat));
  }
  events.sort((a, b) => a.startBeat - b.startBeat || a.voice.localeCompare(b.voice));

  return {
    schemaVersion: 'm8str0.plan.v2',
    id: `plan-${hashString(`${spec.id}:${spec.seed}:${JSON.stringify(overrides)}`).toString(16)}`,
    generatedAt: new Date().toISOString(),
    spec,
    durationBeats,
    sections,
    phrases,
    constraints,
    invariants,
    observability: projectionObservability(),
    events,
    states,
    decisions,
    overrides: { ...overrides },
  };
}

export function stateAtBeat(plan: CompositionPlan, beat: number): MusicalStateSnapshot {
  const selected = snapshotBounds(plan.states, beat).from;
  if (plan.schemaVersion !== 'm8str0.plan.v2' || !plan.phrases?.length || !selected.planes) return selected;

  const clampedBeat = Math.max(0, Math.min(beat, Math.max(0, plan.durationBeats - 0.0001)));
  return withLiveCoordinates(plan, selected, clampedBeat);
}

/**
 * Continuous display/runtime projection x-hat(t). The plan's half-beat samples
 * remain unchanged; only continuous fields blend between their neighbors.
 */
export function presentationStateAtBeat(plan: CompositionPlan, beat: number): MusicalPresentationState {
  const clampedBeat = Math.max(0, Math.min(beat, Math.max(0, plan.durationBeats - 0.0001)));
  const { from, to } = snapshotBounds(plan.states, clampedBeat);
  const span = Math.max(0, to.beat - from.beat);
  const mix = span > 0 ? clamp01((clampedBeat - from.beat) / span) : 0;
  const blended = plan.schemaVersion === 'm8str0.plan.v2' && from.planes && to.planes
    ? blendContinuousSnapshot(from, to, mix, from)
    : from;
  return {
    ...withLiveCoordinates(plan, blended, clampedBeat),
    presentation: { fromBeat: from.beat, toBeat: to.beat, mix },
  };
}

/** Apply display-only EMA damping without mutating or relabeling CANON state. */
export function dampPresentationState(
  previous: MusicalPresentationState,
  target: MusicalPresentationState,
  alpha: number,
): MusicalPresentationState {
  const blended = blendContinuousSnapshot(previous, target, clamp01(alpha), target);
  return {
    ...blended,
    beat: target.beat,
    bar: target.bar,
    phase: target.phase,
    cadence: target.cadence,
    metrics: metricsAtPhase(blended.metrics, target.phase),
    planes: {
      ...blended.planes,
      temporal: {
        ...blended.planes.temporal,
        beat: target.beat,
        bar: target.bar,
        phraseIndex: target.planes.temporal.phraseIndex,
      },
      structural: {
        ...blended.planes.structural,
        formPosition: target.phase.form,
      },
    },
    presentation: target.presentation,
  };
}

export function decisionAtBeat(plan: CompositionPlan, beat: number): CanonDecision | null {
  let selected: CanonDecision | null = null;
  for (const decision of plan.decisions) {
    if (decision.atBeat > beat) break;
    selected = decision;
  }
  return selected ?? plan.decisions[0] ?? null;
}

/** Resultant-vector alignment of the five nested structural clocks. */
export function phaseAlignment(phase: MultiscalePhase): number {
  const angles = Object.values(phase).map((value) => value * Math.PI * 2);
  const x = average(angles.map(Math.cos));
  const y = average(angles.map(Math.sin));
  return clamp01(Math.sqrt(x * x + y * y));
}

/** @deprecated Use phaseAlignment; retained for plan-tool compatibility. */
export const phaseOrbitAlignment = phaseAlignment;

function snapshotBounds(states: MusicalStateSnapshot[], beat: number): {
  from: MusicalStateSnapshot;
  to: MusicalStateSnapshot;
} {
  let from = states[0]!;
  let to = states[states.length - 1] ?? from;
  for (const state of states) {
    if (state.beat <= beat) from = state;
    if (state.beat >= beat) { to = state; break; }
  }
  return { from, to };
}

function withLiveCoordinates(
  plan: CompositionPlan,
  state: MusicalStateSnapshot,
  beat: number,
): MusicalStateSnapshot {
  if (plan.schemaVersion !== 'm8str0.plan.v2' || !plan.phrases?.length || !state.planes) return state;
  const section = sectionAtBeat(plan.sections, beat);
  const phrase = phraseAtBeat(plan.phrases, beat);
  const phase = phaseAt(beat, plan.spec, section, phrase, plan.durationBeats);
  const cadence = cadenceAt(plan.spec, section, phrase, plan.durationBeats);
  const bar = Math.floor(beat / plan.spec.beatsPerBar);
  return {
    ...state,
    beat,
    bar,
    phase,
    cadence,
    metrics: metricsAtPhase(state.metrics, phase),
    planes: {
      ...state.planes,
      temporal: {
        ...state.planes.temporal,
        beat,
        bar,
        phraseIndex: phrase.index,
      },
      structural: {
        ...state.planes.structural,
        formPosition: phase.form,
      },
    },
  };
}

function blendContinuousSnapshot(
  from: MusicalStateSnapshot,
  to: MusicalStateSnapshot,
  mix: number,
  discrete: MusicalStateSnapshot,
): MusicalStateSnapshot {
  const t = clamp01(mix);
  const coherenceComponents: CoherenceComponents = {
    phase: lerp(from.metrics.coherenceComponents.phase, to.metrics.coherenceComponents.phase, t),
    tonal: lerp(from.metrics.coherenceComponents.tonal, to.metrics.coherenceComponents.tonal, t),
    motif: lerp(from.metrics.coherenceComponents.motif, to.metrics.coherenceComponents.motif, t),
    energyDensity: lerp(from.metrics.coherenceComponents.energyDensity, to.metrics.coherenceComponents.energyDensity, t),
    spectral: lerp(from.metrics.coherenceComponents.spectral, to.metrics.coherenceComponents.spectral, t),
    structural: lerp(from.metrics.coherenceComponents.structural, to.metrics.coherenceComponents.structural, t),
  };
  const mismatchComponents: MismatchComponents = {
    energyDensity: lerp(from.metrics.mismatchComponents.energyDensity, to.metrics.mismatchComponents.energyDensity, t),
    energySpectrum: lerp(from.metrics.mismatchComponents.energySpectrum, to.metrics.mismatchComponents.energySpectrum, t),
    tensionForm: lerp(from.metrics.mismatchComponents.tensionForm, to.metrics.mismatchComponents.tensionForm, t),
    motifNovelty: lerp(from.metrics.mismatchComponents.motifNovelty, to.metrics.mismatchComponents.motifNovelty, t),
    registerDensity: lerp(from.metrics.mismatchComponents.registerDensity, to.metrics.mismatchComponents.registerDensity, t),
    rhythmRole: lerp(from.metrics.mismatchComponents.rhythmRole, to.metrics.mismatchComponents.rhythmRole, t),
  };
  const metrics: CanonMetrics = {
    coherence: lerp(from.metrics.coherence, to.metrics.coherence, t),
    coherenceComponents,
    accessibleFutures: lerp(from.metrics.accessibleFutures, to.metrics.accessibleFutures, t),
    headroom: lerp(from.metrics.headroom, to.metrics.headroom, t),
    pressure: lerp(from.metrics.pressure, to.metrics.pressure, t),
    mismatchGradient: lerp(from.metrics.mismatchGradient, to.metrics.mismatchGradient, t),
    mismatchComponents,
    novelty: lerp(from.metrics.novelty, to.metrics.novelty, t),
  };
  const planes: MusicalPlanes = {
    tonal: {
      ...discrete.planes.tonal,
      harmonicTension: lerp(from.planes.tonal.harmonicTension, to.planes.tonal.harmonicTension, t),
      tonalStability: lerp(from.planes.tonal.tonalStability, to.planes.tonal.tonalStability, t),
      register: lerp(from.planes.tonal.register, to.planes.tonal.register, t),
    },
    temporal: {
      ...discrete.planes.temporal,
      rhythmicDensity: lerp(from.planes.temporal.rhythmicDensity, to.planes.temporal.rhythmicDensity, t),
      rhythmicActivity: lerp(from.planes.temporal.rhythmicActivity, to.planes.temporal.rhythmicActivity, t),
      pulseLegibility: lerp(from.planes.temporal.pulseLegibility, to.planes.temporal.pulseLegibility, t),
      syncopation: lerp(from.planes.temporal.syncopation, to.planes.temporal.syncopation, t),
      cadenceStrength: lerp(from.planes.temporal.cadenceStrength, to.planes.temporal.cadenceStrength, t),
    },
    energetic: {
      energy: lerp(from.planes.energetic.energy, to.planes.energetic.energy, t),
      density: lerp(from.planes.energetic.density, to.planes.energetic.density, t),
      articulationPressure: lerp(from.planes.energetic.articulationPressure, to.planes.energetic.articulationPressure, t),
    },
    spectral: {
      brightness: lerp(from.planes.spectral.brightness, to.planes.spectral.brightness, t),
      spectralWidth: lerp(from.planes.spectral.spectralWidth, to.planes.spectral.spectralWidth, t),
      harmonicLoad: lerp(from.planes.spectral.harmonicLoad, to.planes.spectral.harmonicLoad, t),
    },
    structural: {
      ...discrete.planes.structural,
      motifIdentity: lerp(from.planes.structural.motifIdentity, to.planes.structural.motifIdentity, t),
      novelty: lerp(from.planes.structural.novelty, to.planes.structural.novelty, t),
      formPosition: lerp(from.planes.structural.formPosition, to.planes.structural.formPosition, t),
    },
  };
  return {
    ...discrete,
    energy: planes.energetic.energy,
    density: planes.energetic.density,
    spectralWidth: planes.spectral.spectralWidth,
    tension: planes.tonal.harmonicTension,
    motifSimilarity: planes.structural.motifIdentity,
    planes,
    metrics,
  };
}

function metricsAtPhase(metrics: CanonMetrics, phase: MultiscalePhase): CanonMetrics {
  const coherenceComponents = { ...metrics.coherenceComponents, phase: phaseAlignment(phase) };
  return {
    ...metrics,
    coherenceComponents,
    coherence: weightedAverage(coherenceComponents, {
      phase: 0.13,
      tonal: 0.18,
      motif: 0.19,
      energyDensity: 0.17,
      spectral: 0.14,
      structural: 0.19,
    }),
  };
}

function buildDecision(
  spec: CompositionSpec,
  sectionIndex: number,
  atBeat: number,
  memory: DecisionMemory,
  constraints: MusicalConstraint[],
  invariants: OperationalInvariant[],
  overrides: Record<string, TransformationKind>,
): CanonDecision {
  const id = `transition-${sectionIndex}`;
  const sectionLabel = spec.form[sectionIndex] ?? `S${sectionIndex + 1}`;
  const role = trajectoryRole(sectionLabel, sectionIndex, spec.form.length);
  const history = historyFromMemory(memory, sectionIndex, spec.beatsPerBar);
  const context = evaluationContext(spec, sectionIndex, sectionLabel, role, history);
  const currentEvaluation = evaluateMusicalState(memory.current, context, constraints, invariants, 0.5);

  const candidates: CandidateTransition[] = (['recall', 'develop', 'contrast'] as TransformationKind[]).map((transformation) => {
    const operations = operationsFor(
      transformation,
      sectionIndex,
      spec.energyArc[sectionIndex] ?? 0.5,
      memory.current.energetic.energy,
      0,
    );
    const proposedState = projectCandidateState(spec, sectionIndex, transformation, operations, memory.current, 0);
    const futureSpace = estimateFutureSpace(spec, sectionIndex, proposedState, memory, constraints, invariants);
    const evaluated = evaluateMusicalState(proposedState, context, constraints, invariants, futureSpace.score);
    const prior = transformationPrior(role, transformation);
    const score = clamp01(
      evaluated.trajectoryFit * 0.29
      + evaluated.metrics.coherence * 0.24
      + evaluated.constraintSatisfaction * 0.21
      + futureSpace.score * 0.2
      + prior * 0.06
      - evaluated.hardViolationCount * 0.24,
    );
    const copy = TRANSFORM_LABELS[transformation];
    const corrections = unique(evaluated.constraintEvaluations
      .flatMap((evaluation) => evaluation.correctionOpportunity ? [evaluation.correctionOpportunity] : []));
    const violations = evaluated.constraintEvaluations
      .filter((evaluation) => evaluation.status === 'violated')
      .map((evaluation) => constraintLabel(constraints, evaluation.constraintId));

    return {
      id: `${id}-${transformation}`,
      transformation,
      operations,
      label: copy.label,
      description: copy.description,
      score,
      trajectoryFit: evaluated.trajectoryFit,
      proposedState,
      metrics: evaluated.metrics,
      metricDeltas: {
        coherence: evaluated.metrics.coherence - currentEvaluation.metrics.coherence,
        accessibleFutures: evaluated.metrics.accessibleFutures - currentEvaluation.metrics.accessibleFutures,
        headroom: evaluated.metrics.headroom - currentEvaluation.metrics.headroom,
        pressure: evaluated.metrics.pressure - currentEvaluation.metrics.pressure,
        mismatchGradient: evaluated.metrics.mismatchGradient - currentEvaluation.metrics.mismatchGradient,
      },
      futureSpace,
      constraintEvaluations: evaluated.constraintEvaluations,
      invariantEffects: evaluated.invariantEvaluations,
      changed: describeChanges(memory.current, proposedState, operations),
      rationale: describeRationale(evaluated, futureSpace, role),
      corrections,
      violations,
      selected: false,
    } satisfies CandidateTransition;
  });

  const override = overrides[id];
  const viable = candidates.filter((candidate) => !candidate.constraintEvaluations.some((evaluation) => evaluation.hardViolation));
  const selected = (override ? candidates.find((candidate) => candidate.transformation === override) : undefined)
    ?? [...(viable.length > 0 ? viable : candidates)].sort((a, b) => b.score - a.score)[0]!;
  for (const candidate of candidates) candidate.selected = candidate.id === selected.id;

  return {
    id,
    sectionIndex,
    sectionLabel,
    atBeat,
    trajectoryRole: role,
    trajectoryGoal: trajectoryGoalText(role),
    history,
    selectedCandidateId: selected.id,
    candidates,
  };
}

function estimateFutureSpace(
  spec: CompositionSpec,
  sectionIndex: number,
  proposedState: MusicalPlanes,
  memory: DecisionMemory,
  constraints: MusicalConstraint[],
  invariants: OperationalInvariant[],
): AccessibleFutureEstimate {
  const nextIndex = Math.min(sectionIndex + 1, spec.form.length - 1);
  const nextLabel = spec.form[nextIndex] ?? 'CONTINUATION';
  const nextRole = trajectoryRole(nextLabel, nextIndex, spec.form.length);
  const nextMemory = advanceMemory(memory, proposedState, proposedState.structural.transformation, sectionIndex);
  const nextHistory = historyFromMemory(nextMemory, nextIndex, spec.beatsPerBar);
  const context = evaluationContext(spec, nextIndex, nextLabel, nextRole, nextHistory);
  const nodes = (['recall', 'develop', 'contrast'] as TransformationKind[]).flatMap((transformation) => {
    return [0, 1].map((variant) => {
      const operations = operationsFor(
        transformation,
        nextIndex,
        spec.energyArc[nextIndex] ?? proposedState.energetic.energy,
        proposedState.energetic.energy,
        variant,
      );
      const future = projectCandidateState(spec, nextIndex, transformation, operations, proposedState, variant);
      const evaluation = evaluateMusicalState(future, context, constraints, invariants, 0.5);
      return {
        id: `future-${sectionIndex}-${transformation}-${variant}`,
        transformation,
        variant,
        viable: evaluation.hardViolationCount === 0,
        hardViolationCount: evaluation.hardViolationCount,
        diversityVector: stateVector(future),
      };
    });
  });
  const viableNodes = nodes.filter((node) => node.viable);
  const diversity = pairwiseDiversity(viableNodes.map((node) => node.diversityVector));
  const viableRatio = viableNodes.length / Math.max(1, nodes.length);
  const terminalScale = sectionIndex >= spec.form.length - 1 ? 0.62 : 1;
  const score = clamp01((viableRatio * 0.66 + diversity * 0.34) * terminalScale);
  return {
    total: nodes.length,
    viable: viableNodes.length,
    constrainedOut: nodes.length - viableNodes.length,
    diversity,
    score,
    nodes,
  };
}

function projectCandidateState(
  spec: CompositionSpec,
  sectionIndex: number,
  transformation: TransformationKind,
  operations: TransformationOperation[],
  current: MusicalPlanes,
  variant: number,
): MusicalPlanes {
  const label = spec.form[sectionIndex] ?? `S${sectionIndex + 1}`;
  const role = trajectoryRole(label, sectionIndex, spec.form.length);
  const formPosition = sectionIndex / Math.max(1, spec.form.length - 1);
  const targetEnergy = clamp01(spec.energyArc[sectionIndex] ?? current.energetic.energy);
  const progression = progressionFor(spec, sectionIndex, transformation);
  const harmonicRegion = progression[0] ?? 0;
  const tension = average(progression.map((degree) => chordTension(degree, sectionIndex, spec.form.length)));
  const motif = transformMotif(spec.motif, transformation, sectionIndex, variant);
  const motifIdentity = sequenceSimilarity(spec.motif, motif);
  const registerShift = operations.includes('register-shift') ? (variant === 0 ? 9 : -5) : 0;
  const register = clampRange(
    60 + average(motif.map((degree) => MODE_INTERVALS[spec.mode][mod(degree, 7)] ?? 0)) + registerShift,
    42,
    86,
  );
  const tonalMovement = circularDistance(current.tonal.harmonicRegion, harmonicRegion, 7);
  const tonicPresence = progression.filter((degree) => degree === 0).length / Math.max(1, progression.length);
  const tonalStability = clamp01(0.76 - tonalMovement * 0.46 + tonicPresence * 0.32 + signedNoise(spec.seed, `tonal:${sectionIndex}:${transformation}:${variant}`, 0.03));
  const styleDensity = spec.style === 'ambient' ? 0.2 : spec.style === 'pulse' ? 0.5 : spec.style === 'nocturne' ? 0.34 : 0.4;
  const densityOperation = operations.includes('density-expansion') ? 0.12 : operations.includes('density-contraction') ? -0.11 : 0;
  const density = clamp01(styleDensity + targetEnergy * 0.42 + densityOperation + signedNoise(spec.seed, `density:${sectionIndex}:${transformation}:${variant}`, 0.035));
  const syncopation = clamp01(
    (spec.style === 'pulse' ? 0.38 : 0.2)
    + (operations.includes('rhythmic-displacement') ? 0.24 : 0)
    + signedNoise(spec.seed, `sync:${sectionIndex}:${transformation}:${variant}`, 0.03),
  );
  const rhythmicActivity = clamp01(density * 0.74 + targetEnergy * 0.18 + syncopation * 0.08);
  const pulseLegibility = clamp01(0.9 - syncopation * 0.38 - Math.max(0, density - 0.78) * 0.9 + (spec.style === 'pulse' ? 0.07 : 0));
  const spectralOperation = operations.includes('spectral-opening') ? 0.11 : operations.includes('spectral-closing') ? -0.1 : 0;
  const spectralWidth = clamp01(0.2 + targetEnergy * 0.52 + density * 0.16 + spectralOperation + Math.max(0, register - 72) / 80);
  const brightness = clamp01(0.24 + spectralWidth * 0.58 + (register - 48) / 100);
  const harmonicLoad = clamp01(spectralWidth * 0.54 + density * 0.26 + tension * 0.2);
  const novelty = clamp01(
    vectorDistance(stateVector(current), [
      harmonicRegion / 6, tension, tonalStability, register / 96,
      rhythmicActivity, pulseLegibility, targetEnergy, density, spectralWidth, motifIdentity,
    ]) * 0.7
    + (1 - motifIdentity) * 0.3,
  );

  return {
    tonal: {
      chord: chordName(spec.tonic, spec.mode, harmonicRegion),
      key: spec.tonic,
      mode: spec.mode,
      harmonicRegion,
      harmonicTension: tension,
      tonalStability,
      register,
      motifPitchState: motif,
    },
    temporal: {
      beat: sectionIndex * spec.beatsPerBar * 4,
      bar: sectionIndex * 4,
      phraseIndex: sectionIndex,
      rhythmicDensity: density,
      rhythmicActivity,
      pulseLegibility,
      syncopation,
      cadenceStrength: role === 'resolve' ? 0.84 : role === 'intensify' ? 0.43 : 0.61,
    },
    energetic: {
      energy: targetEnergy,
      density,
      articulationPressure: clamp01(rhythmicActivity * 0.48 + tension * 0.3 + targetEnergy * 0.22),
    },
    spectral: { brightness, spectralWidth, harmonicLoad },
    structural: {
      motifIdentity,
      novelty,
      sectionId: `section-${sectionIndex}`,
      sectionLabel: label,
      transformation,
      operations,
      formPosition,
      trajectoryRole: role,
    },
  };
}

function evaluateMusicalState(
  planes: MusicalPlanes,
  context: EvaluationContext,
  constraints: MusicalConstraint[],
  invariants: OperationalInvariant[],
  accessibleFutures: number,
): EvaluationResult {
  const headroom = rawHeadroom(planes);
  const mismatchComponents = mismatchFor(planes, context);
  const mismatchGradient = weightedAverage(mismatchComponents, {
    energyDensity: 0.2,
    energySpectrum: 0.17,
    tensionForm: 0.21,
    motifNovelty: 0.2,
    registerDensity: 0.1,
    rhythmRole: 0.12,
  });
  const coherenceComponents = coherenceFor(planes, context);
  const coherence = weightedAverage(coherenceComponents, {
    phase: 0.13,
    tonal: 0.18,
    motif: 0.19,
    energyDensity: 0.17,
    spectral: 0.14,
    structural: 0.19,
  });
  const rawPressure = clamp01(
    planes.energetic.articulationPressure * 0.31
    + planes.spectral.harmonicLoad * 0.25
    + planes.tonal.harmonicTension * 0.16
    + mismatchGradient * 0.28,
  );
  const values: ConstraintValues = {
    motifIdentity: planes.structural.motifIdentity,
    pulseLegibility: planes.temporal.pulseLegibility,
    tonalStability: planes.tonal.tonalStability,
    density: planes.energetic.density,
    spectralWidth: planes.spectral.spectralWidth,
    headroom,
    pressure: rawPressure,
    formPosition: planes.structural.formPosition,
    tension: planes.tonal.harmonicTension,
    rhythmicActivity: planes.temporal.rhythmicActivity,
  };
  const firstPass = evaluateConstraintSet(constraints, values, context);
  const pressure = clamp01(firstPass.pressure * 0.62 + mismatchGradient * 0.25 + rawPressure * 0.13);
  const finalSet = evaluateConstraintSet(constraints, { ...values, pressure }, context);
  const invariantEvaluations = evaluateInvariants(invariants, finalSet.evaluations);
  const trajectoryFit = trajectoryFitFor(planes, context, mismatchGradient);

  return {
    metrics: {
      coherence,
      coherenceComponents,
      accessibleFutures: clamp01(accessibleFutures),
      headroom,
      pressure,
      mismatchGradient,
      mismatchComponents,
      novelty: planes.structural.novelty,
    },
    trajectoryFit,
    constraintEvaluations: finalSet.evaluations,
    invariantEvaluations,
    constraintSatisfaction: finalSet.satisfaction,
    hardViolationCount: finalSet.hardViolationCount,
  };
}

function coherenceFor(planes: MusicalPlanes, context: EvaluationContext): CoherenceComponents {
  const role = context.trajectoryRole;
  const cadenceTarget = role === 'resolve' ? 0.86 : role === 'intensify' ? 0.43 : 0.61;
  const tonalTarget = role === 'resolve' ? 0.88 : role === 'intensify' ? 0.55 : 0.72;
  const motifTarget = role === 'resolve' ? 0.9 : role === 'intensify' ? 0.56 : 0.74;
  const densityGapTarget = role === 'resolve' ? -0.08 : role === 'intensify' ? 0.04 : -0.01;
  const spectralTarget = clamp01(0.2 + context.targetEnergy * 0.62 + (role === 'intensify' ? 0.08 : role === 'resolve' ? -0.05 : 0));
  const transformationRunPenalty = Math.max(0, context.history.transformationRun - 2) * 0.12;
  const structuralTarget = role === 'resolve'
    ? (planes.structural.transformation === 'recall' ? 0.96 : 0.7)
    : role === 'intensify'
      ? (planes.structural.transformation === 'contrast' || planes.structural.transformation === 'develop' ? 0.9 : 0.62)
      : (planes.structural.transformation === 'develop' ? 0.92 : 0.74);
  return {
    phase: fit(planes.temporal.cadenceStrength, cadenceTarget, 0.42),
    tonal: fit(planes.tonal.tonalStability, tonalTarget, 0.5),
    motif: fit(planes.structural.motifIdentity, motifTarget, 0.5),
    energyDensity: fit(planes.energetic.density - planes.energetic.energy, densityGapTarget, 0.5),
    spectral: fit(planes.spectral.spectralWidth, spectralTarget, 0.54),
    structural: clamp01(structuralTarget - transformationRunPenalty),
  };
}

function mismatchFor(planes: MusicalPlanes, context: EvaluationContext): MismatchComponents {
  const role = context.trajectoryRole;
  const targetTension = role === 'intensify' ? 0.76 : role === 'resolve' ? 0.2 : 0.48;
  const noveltyTarget = role === 'intensify' ? 0.74 : role === 'resolve' ? 0.24 : 0.5;
  const rhythmTarget = role === 'intensify' ? 0.78 : role === 'resolve' ? 0.36 : 0.58;
  const densityTarget = clamp01(context.targetEnergy * 0.72 + (role === 'resolve' ? 0.02 : 0.18));
  const spectrumTarget = clamp01(0.22 + context.targetEnergy * 0.65 + (role === 'intensify' ? 0.08 : 0));
  const registerLoad = clamp01((planes.tonal.register - 48) / 38 * planes.energetic.density);
  const registerTarget = role === 'intensify' ? 0.72 : role === 'resolve' ? 0.36 : 0.52;
  return {
    energyDensity: normalizedGap(planes.energetic.density, densityTarget, 0.55),
    energySpectrum: normalizedGap(planes.spectral.spectralWidth, spectrumTarget, 0.6),
    tensionForm: normalizedGap(planes.tonal.harmonicTension, targetTension, 0.7),
    motifNovelty: normalizedGap(planes.structural.novelty, noveltyTarget, 0.65),
    registerDensity: normalizedGap(registerLoad, registerTarget, 0.65),
    rhythmRole: normalizedGap(planes.temporal.rhythmicActivity, rhythmTarget, 0.65),
  };
}

function trajectoryFitFor(planes: MusicalPlanes, context: EvaluationContext, mismatch: number): number {
  const energyFit = fit(planes.energetic.energy, context.targetEnergy, 0.55);
  const role = context.trajectoryRole;
  const directionFit = role === 'intensify'
    ? fit(planes.structural.novelty, 0.7, 0.65)
    : role === 'resolve'
      ? average([fit(planes.structural.motifIdentity, 0.9, 0.55), fit(planes.tonal.harmonicTension, 0.2, 0.65)])
      : fit(planes.structural.novelty, 0.5, 0.65);
  return clamp01(energyFit * 0.38 + directionFit * 0.38 + (1 - mismatch) * 0.24);
}

function buildStateTrajectory(
  spec: CompositionSpec,
  sections: CompositionSection[],
  targets: MusicalPlanes[],
  phrases: CompositionPhrase[],
  decisions: CanonDecision[],
  constraints: MusicalConstraint[],
  invariants: OperationalInvariant[],
): MusicalStateSnapshot[] {
  const states: MusicalStateSnapshot[] = [];
  const durationBeats = spec.bars * spec.beatsPerBar;
  const resolution = 0.5;
  let densityDrift = 0;
  for (let beat = 0, sampleIndex = 0; beat < durationBeats; beat += resolution, sampleIndex++) {
    const sectionIndex = Math.max(0, sections.findIndex((section) => beat >= section.startBeat && beat < section.startBeat + section.lengthBeats));
    const section = sections[sectionIndex] ?? sections[sections.length - 1]!;
    const target = targets[sectionIndex] ?? targets[targets.length - 1]!;
    const prior = targets[Math.max(0, sectionIndex - 1)] ?? target;
    const localProgress = clamp01((beat - section.startBeat) / Math.max(resolution, section.lengthBeats));
    const eased = smoothstep(localProgress);
    const bar = Math.floor(beat / spec.beatsPerBar);
    const localBar = Math.max(0, bar - Math.floor(section.startBeat / spec.beatsPerBar));
    const chordDegree = section.progression[localBar % section.progression.length] ?? 0;
    const phrase = phraseAtBeat(phrases, beat);
    const phase = phaseAt(beat, spec, section, phrase, durationBeats);
    const cadence = cadenceAt(spec, section, phrase, durationBeats);
    densityDrift = correlatedDrift(
      densityDrift,
      0,
      signedNoise(spec.seed, `state-density:${sampleIndex}`, 1),
      0.88,
      0.12,
    );
    const planes = interpolatePlanes(spec, section, prior, target, chordDegree, beat, bar, phrase.index, eased, densityDrift);
    const history = historyFromStates(states, planes, sections, sectionIndex, beat, spec.beatsPerBar);
    const context = evaluationContext(spec, sectionIndex, section.label, section.trajectoryRole, history);
    const sectionDecision = sectionIndex > 0 ? decisions[sectionIndex - 1] : null;
    const accessible = sectionDecision
      ? sectionDecision.candidates.find((candidate) => candidate.selected)?.futureSpace.score ?? 0.5
      : openingAccessibleFutures(decisions);
    const evaluation = evaluateMusicalState(planes, context, constraints, invariants, accessible);

    states.push({
      beat,
      bar,
      sectionId: section.id,
      sectionLabel: section.label,
      chord: planes.tonal.chord,
      energy: planes.energetic.energy,
      density: planes.energetic.density,
      spectralWidth: planes.spectral.spectralWidth,
      tension: planes.tonal.harmonicTension,
      motifSimilarity: planes.structural.motifIdentity,
      planes,
      metrics: metricsAtPhase(evaluation.metrics, phase),
      phase,
      cadence,
      history,
      constraintEvaluations: evaluation.constraintEvaluations,
      invariantEvaluations: evaluation.invariantEvaluations,
    });
  }
  return states;
}

function interpolatePlanes(
  spec: CompositionSpec,
  section: CompositionSection,
  prior: MusicalPlanes,
  target: MusicalPlanes,
  chordDegree: number,
  beat: number,
  bar: number,
  phraseIndex: number,
  progress: number,
  densityDrift: number,
): MusicalPlanes {
  const energy = clamp01(lerp(prior.energetic.energy, target.energetic.energy, progress));
  const density = clamp01(lerp(prior.energetic.density, target.energetic.density, progress) + densityDrift * 0.026);
  const tension = chordTension(chordDegree, section.visualIndex, spec.form.length);
  const spectralWidth = clamp01(lerp(prior.spectral.spectralWidth, target.spectral.spectralWidth, progress));
  const register = lerp(prior.tonal.register, target.tonal.register, progress);
  const motifIdentity = clamp01(lerp(prior.structural.motifIdentity, target.structural.motifIdentity, progress));
  const novelty = clamp01(lerp(prior.structural.novelty, target.structural.novelty, progress));
  const rhythmicActivity = clamp01(lerp(prior.temporal.rhythmicActivity, target.temporal.rhythmicActivity, progress));
  const pulseLegibility = clamp01(lerp(prior.temporal.pulseLegibility, target.temporal.pulseLegibility, progress));
  const syncopation = clamp01(lerp(prior.temporal.syncopation, target.temporal.syncopation, progress));
  const brightness = clamp01(lerp(prior.spectral.brightness, target.spectral.brightness, progress));
  const harmonicLoad = clamp01(spectralWidth * 0.54 + density * 0.26 + tension * 0.2);
  return {
    tonal: {
      ...target.tonal,
      chord: chordName(spec.tonic, spec.mode, chordDegree),
      harmonicRegion: chordDegree,
      harmonicTension: tension,
      register,
      tonalStability: clamp01(lerp(prior.tonal.tonalStability, target.tonal.tonalStability, progress)),
    },
    temporal: {
      ...target.temporal,
      beat,
      bar,
      phraseIndex,
      rhythmicDensity: density,
      rhythmicActivity,
      pulseLegibility,
      syncopation,
      cadenceStrength: clamp01(lerp(prior.temporal.cadenceStrength, target.temporal.cadenceStrength, progress)),
    },
    energetic: {
      energy,
      density,
      articulationPressure: clamp01(rhythmicActivity * 0.48 + tension * 0.3 + energy * 0.22),
    },
    spectral: { brightness, spectralWidth, harmonicLoad },
    structural: {
      ...target.structural,
      motifIdentity,
      novelty,
      formPosition: beat / Math.max(1, spec.bars * spec.beatsPerBar),
    },
  };
}

function initialMemory(spec: CompositionSpec): DecisionMemory {
  const initialOperations = operationsFor('recall', 0, spec.energyArc[0] ?? 0.3, spec.energyArc[0] ?? 0.3, 0);
  const seedPlanes = projectCandidateState(spec, 0, 'recall', initialOperations, emptyPlanes(spec), 0);
  return {
    current: seedPlanes,
    transformations: [],
    harmonicRegions: [0],
    densityHistory: [seedPlanes.energetic.density],
    tensionHistory: [seedPlanes.tonal.harmonicTension],
    registerHistory: [seedPlanes.tonal.register],
    rhythmHistory: [seedPlanes.temporal.rhythmicActivity],
    motifRecurrenceCount: 1,
    lastRecallSection: 0,
  };
}

function emptyPlanes(spec: CompositionSpec): MusicalPlanes {
  const energy = clamp01(spec.energyArc[0] ?? 0.3);
  return {
    tonal: {
      chord: chordName(spec.tonic, spec.mode, 0), key: spec.tonic, mode: spec.mode,
      harmonicRegion: 0, harmonicTension: 0.16, tonalStability: 0.9, register: 64,
      motifPitchState: [...spec.motif],
    },
    temporal: {
      beat: 0, bar: 0, phraseIndex: 0, rhythmicDensity: 0.35, rhythmicActivity: 0.35,
      pulseLegibility: 0.9, syncopation: 0.2, cadenceStrength: 0.6,
    },
    energetic: { energy, density: 0.35, articulationPressure: 0.25 },
    spectral: { brightness: 0.38, spectralWidth: 0.36, harmonicLoad: 0.3 },
    structural: {
      motifIdentity: 1, novelty: 0, sectionId: 'section-0', sectionLabel: spec.form[0] ?? 'A',
      transformation: 'recall', operations: ['motif-recall'], formPosition: 0,
      trajectoryRole: trajectoryRole(spec.form[0] ?? 'A', 0, spec.form.length),
    },
  };
}

function advanceMemory(
  memory: DecisionMemory,
  current: MusicalPlanes,
  transformation: TransformationKind,
  sectionIndex: number,
): DecisionMemory {
  return {
    current,
    transformations: [...memory.transformations, transformation].slice(-6),
    harmonicRegions: [...memory.harmonicRegions, current.tonal.harmonicRegion].slice(-6),
    densityHistory: [...memory.densityHistory, current.energetic.density].slice(-8),
    tensionHistory: [...memory.tensionHistory, current.tonal.harmonicTension].slice(-8),
    registerHistory: [...memory.registerHistory, current.tonal.register].slice(-8),
    rhythmHistory: [...memory.rhythmHistory, current.temporal.rhythmicActivity].slice(-8),
    motifRecurrenceCount: memory.motifRecurrenceCount + (transformation === 'recall' ? 1 : 0),
    lastRecallSection: transformation === 'recall' ? sectionIndex : memory.lastRecallSection,
  };
}

function historyFromMemory(memory: DecisionMemory, sectionIndex: number, beatsPerBar: number): MusicalHistorySummary {
  const transformationRun = trailingRun(memory.transformations);
  const densityTrend = trend(memory.densityHistory);
  const tensionTrend = trend(memory.tensionHistory);
  const unresolvedTension = weightedRecent(memory.tensionHistory);
  return {
    motifRecurrenceCount: memory.motifRecurrenceCount,
    barsSinceMotifRecall: Math.max(0, sectionIndex - memory.lastRecallSection) * 4,
    harmonicRegions: [...memory.harmonicRegions],
    recentTransformations: [...memory.transformations],
    transformationRun,
    densityTrend,
    tensionTrend,
    unresolvedTension,
    registerPersistence: persistence(memory.registerHistory, 24),
    rhythmicPatternPersistence: persistence(memory.rhythmHistory, 1),
    summary: historySummaryText(transformationRun, densityTrend, tensionTrend, unresolvedTension, beatsPerBar),
  };
}

function historyFromStates(
  states: MusicalStateSnapshot[],
  current: MusicalPlanes,
  sections: CompositionSection[],
  sectionIndex: number,
  beat: number,
  beatsPerBar: number,
): MusicalHistorySummary {
  const recent = states.slice(-16);
  const activeSections = sections.slice(0, sectionIndex + 1);
  const transformations = activeSections.map((section) => section.transformation).slice(-6);
  const lastRecall = [...activeSections].reverse().find((section) => section.transformation === 'recall');
  const harmonicRegions = uniqueNumbers([
    ...recent.map((state) => state.planes.tonal.harmonicRegion),
    current.tonal.harmonicRegion,
  ]).slice(-6);
  const densityValues = [...recent.map((state) => state.planes.energetic.density), current.energetic.density];
  const tensionValues = [...recent.map((state) => state.planes.tonal.harmonicTension), current.tonal.harmonicTension];
  const registerValues = [...recent.map((state) => state.planes.tonal.register), current.tonal.register];
  const rhythmValues = [...recent.map((state) => state.planes.temporal.rhythmicActivity), current.temporal.rhythmicActivity];
  const transformationRun = trailingRun(transformations);
  const densityTrend = trend(densityValues);
  const tensionTrend = trend(tensionValues);
  const unresolvedTension = weightedRecent(tensionValues);
  return {
    motifRecurrenceCount: activeSections.filter((section) => section.transformation === 'recall').length,
    barsSinceMotifRecall: lastRecall ? Math.max(0, (beat - lastRecall.startBeat) / beatsPerBar) : beat / beatsPerBar,
    harmonicRegions,
    recentTransformations: transformations,
    transformationRun,
    densityTrend,
    tensionTrend,
    unresolvedTension,
    registerPersistence: persistence(registerValues, 24),
    rhythmicPatternPersistence: persistence(rhythmValues, 1),
    summary: historySummaryText(transformationRun, densityTrend, tensionTrend, unresolvedTension, beatsPerBar),
  };
}

function buildPhrases(spec: CompositionSpec): CompositionPhrase[] {
  // Phrase clocks are global two-bar groupings, deliberately independent of
  // section allocation. A four-bar section therefore contains two phrase cycles.
  const phraseBars = Math.min(2, Math.max(1, spec.bars));
  const phrases: CompositionPhrase[] = [];
  for (let startBar = 0, index = 0; startBar < spec.bars; startBar += phraseBars, index++) {
    const barCount = Math.min(phraseBars, spec.bars - startBar);
    phrases.push({
      id: `phrase-${index}`,
      index,
      startBeat: startBar * spec.beatsPerBar,
      lengthBeats: barCount * spec.beatsPerBar,
      startBar,
      barCount,
    });
  }
  return phrases;
}

function phaseAt(
  beat: number,
  spec: CompositionSpec,
  section: CompositionSection,
  phrase: CompositionPhrase,
  durationBeats: number,
) {
  return {
    beat: modFloat(beat, 1),
    bar: modFloat(beat, spec.beatsPerBar) / spec.beatsPerBar,
    phrase: clamp01((beat - phrase.startBeat) / Math.max(0.5, phrase.lengthBeats)),
    section: clamp01((beat - section.startBeat) / Math.max(0.5, section.lengthBeats)),
    form: clamp01(beat / Math.max(0.5, durationBeats)),
  };
}

function cadenceAt(
  spec: CompositionSpec,
  section: CompositionSection,
  phrase: CompositionPhrase,
  durationBeats: number,
): CadenceRates {
  const beatsPerSecond = spec.bpm / 60;
  return {
    beat: beatsPerSecond,
    bar: beatsPerSecond / spec.beatsPerBar,
    phrase: beatsPerSecond / Math.max(1, phrase.lengthBeats),
    section: beatsPerSecond / Math.max(1, section.lengthBeats),
    form: beatsPerSecond / Math.max(1, durationBeats),
  };
}

function sectionAtBeat(sections: CompositionSection[], beat: number): CompositionSection {
  return sections.find((section) => beat >= section.startBeat && beat < section.startBeat + section.lengthBeats)
    ?? sections[sections.length - 1]!;
}

function phraseAtBeat(phrases: CompositionPhrase[], beat: number): CompositionPhrase {
  return phrases.find((phrase) => beat >= phrase.startBeat && beat < phrase.startBeat + phrase.lengthBeats)
    ?? phrases[phrases.length - 1]!;
}

function buildEvents(
  spec: CompositionSpec,
  sections: CompositionSection[],
  states: MusicalStateSnapshot[],
): ScoreEvent[] {
  const events: ScoreEvent[] = [];
  let expression = initialExpressiveState(states[0]!);
  for (let sectionIndex = 0; sectionIndex < sections.length; sectionIndex++) {
    const section = sections[sectionIndex]!;
    const sectionBars = Math.round(section.lengthBeats / spec.beatsPerBar);
    const transformedMotif = transformMotif(spec.motif, section.transformation, sectionIndex, 0);
    for (let localBar = 0; localBar < sectionBars; localBar++) {
      const globalBar = Math.round(section.startBeat / spec.beatsPerBar) + localBar;
      const beat = globalBar * spec.beatsPerBar;
      const chordDegree = section.progression[localBar % section.progression.length] ?? 0;
      const progress = sectionBars <= 1 ? 1 : localBar / (sectionBars - 1);
      const energyTarget = clamp01(spec.energyArc[sectionIndex] ?? 0.5);
      const priorEnergy = clamp01(spec.energyArc[Math.max(0, sectionIndex - 1)] ?? energyTarget);
      const energy = lerp(priorEnergy, energyTarget, sectionIndex === 0 ? (localBar + 1) / sectionBars : progress);
      const barState = snapshotBounds(states, beat).from;
      expression = advanceExpressiveState(expression, barState, spec.seed, `bar:${globalBar}`);
      const density = clamp01(0.2 + energy * 0.65 + expression.densityDrift * 0.055);
      const spectralWidth = clamp01(0.22 + energy * 0.7 + (section.operations.includes('spectral-opening') ? 0.06 : 0));
      const result = eventsForBar({
        spec, section, transformedMotif, chordDegree, beat, globalBar,
        energy, density, spectralWidth, expression, states,
      });
      events.push(...result.events);
      expression = result.expression;
    }
  }
  return events;
}

function eventsForBar(args: {
  spec: CompositionSpec;
  section: CompositionSection;
  transformedMotif: number[];
  chordDegree: number;
  beat: number;
  globalBar: number;
  energy: number;
  density: number;
  spectralWidth: number;
  expression: ExpressiveState;
  states: MusicalStateSnapshot[];
}): { events: ScoreEvent[]; expression: ExpressiveState } {
  const { spec, section, transformedMotif, chordDegree, beat, globalBar, energy, density, spectralWidth, states } = args;
  let expression = args.expression;
  const events: ScoreEvent[] = [];
  const chord = chordMidi(spec.tonic, spec.mode, chordDegree, 4);
  const root = chordMidi(spec.tonic, spec.mode, chordDegree, 2)[0]!;

  events.push({
    id: `pad-${globalBar}`,
    voice: 'pad', sectionId: section.id, startBeat: beat, durationBeats: spec.beatsPerBar * 0.96,
    midiNotes: chord,
    velocity: clamp01(0.2 + energy * 0.45 + expression.velocityDrift * 0.025),
    brightness: clamp01(spectralWidth + expression.brightnessDrift * 0.035),
    expression: { ...expression },
  });

  const bassPulses = density > 0.62 ? 2 : 1;
  for (let pulse = 0; pulse < bassPulses; pulse++) {
    events.push({
      id: `bass-${globalBar}-${pulse}`,
      voice: 'bass', sectionId: section.id,
      startBeat: beat + pulse * (spec.beatsPerBar / bassPulses),
      durationBeats: spec.beatsPerBar / bassPulses * 0.82,
      midiNotes: [root],
      velocity: clamp01(0.34 + energy * 0.42 + expression.velocityDrift * 0.035),
      brightness: clamp01(0.22 + spectralWidth * 0.25 + expression.brightnessDrift * 0.025),
      expression: { ...expression },
    });
  }

  const steps = transformedMotif.length;
  const stepBeats = spec.beatsPerBar / Math.max(steps, 1);
  for (let step = 0; step < steps; step++) {
    const nominalStart = beat + step * stepBeats;
    const state = snapshotBounds(states, nominalStart).from;
    expression = advanceExpressiveState(expression, state, spec.seed, `melody:${globalBar}:${step}`);
    const restChance = clamp01(0.38 - density * 0.3);
    if (unitNoise(spec.seed, `rest:${globalBar}:${step}`) < restChance && step !== 0) continue;
    const degree = transformedMotif[(step + globalBar) % steps] ?? 0;
    const note = degreeMidi(spec.tonic, spec.mode, degree, 5) + (section.operations.includes('register-shift') && step % 3 === 0 ? 12 : 0);
    const timingOffset = expression.timingDrift * stepBeats * 0.055;
    const startBeat = clampRange(nominalStart + timingOffset, beat, beat + spec.beatsPerBar - 0.02);
    const urgentContrast = section.trajectoryRole === 'intensify' && state.metrics.mismatchGradient > 0.72 ? 0.035 : 0;
    const gate = spec.style === 'ambient'
      ? 1.28
      : clampRange(0.955 - expression.articulation * 0.085 - urgentContrast, 0.84, 0.96);
    events.push({
      id: `melody-${globalBar}-${step}`,
      voice: 'melody', sectionId: section.id, startBeat,
      durationBeats: stepBeats * gate,
      midiNotes: [Math.min(96, note)],
      velocity: clamp01(0.34 + energy * 0.52 + expression.velocityDrift * 0.055),
      brightness: clamp01(0.38 + spectralWidth * 0.54 + expression.brightnessDrift * 0.045),
      expression: { ...expression },
    });
  }

  const pulseCount = spec.style === 'ambient' ? (energy > 0.48 ? 2 : 0) : Math.max(1, Math.round(spec.beatsPerBar * density));
  for (let pulse = 0; pulse < pulseCount; pulse++) {
    events.push({
      id: `pulse-${globalBar}-${pulse}`,
      voice: 'pulse', sectionId: section.id,
      startBeat: beat + pulse * (spec.beatsPerBar / Math.max(1, pulseCount)), durationBeats: 0.09,
      midiNotes: [84 + (pulse % 2) * 3],
      velocity: clamp01(0.16 + energy * 0.34 + expression.velocityDrift * 0.025),
      brightness: clamp01(0.8 + expression.brightnessDrift * 0.025),
      expression: { ...expression },
    });
  }
  return { events, expression };
}

function initialExpressiveState(state: MusicalStateSnapshot): ExpressiveState {
  return {
    velocityDrift: 0,
    timingDrift: 0,
    articulation: clamp01(state.planes.energetic.articulationPressure),
    brightnessDrift: 0,
    densityDrift: 0,
    historyInfluence: 0,
  };
}

function advanceExpressiveState(
  previous: ExpressiveState,
  state: MusicalStateSnapshot,
  seed: string,
  key: string,
): ExpressiveState {
  const historyInfluence = clamp01(
    Math.abs(state.history.densityTrend) * 1.8
    + Math.abs(state.history.tensionTrend) * 1.6
    + state.history.unresolvedTension * 0.32
    + (1 - state.history.rhythmicPatternPersistence) * 0.18,
  );
  const phraseCadencePressure = smoothstep(state.phase.phrase);
  const articulationTarget = clamp01(
    state.planes.energetic.articulationPressure * 0.34
    + state.metrics.mismatchGradient * 0.27
    + state.history.unresolvedTension * 0.13
    + phraseCadencePressure * 0.16
    + historyInfluence * 0.1,
  );
  const velocityTarget = clampSigned(
    (state.energy - 0.5) * 0.55
    + state.history.densityTrend * 0.9
    + state.history.tensionTrend * 0.45,
  );
  const timingTarget = clampSigned(
    (state.planes.temporal.syncopation - 0.5) * 0.55
    + (1 - state.history.rhythmicPatternPersistence) * 0.16,
  );
  const brightnessTarget = clampSigned(
    (state.planes.spectral.brightness - 0.5) * 0.5
    + state.history.tensionTrend * 0.42,
  );
  const densityTarget = clampSigned(
    state.history.densityTrend * 0.9
    + (state.energy - 0.5) * 0.22,
  );

  return {
    velocityDrift: correlatedDrift(previous.velocityDrift, velocityTarget, signedNoise(seed, `${key}:velocity`, 1), 0.87, 0.085),
    timingDrift: correlatedDrift(previous.timingDrift, timingTarget, signedNoise(seed, `${key}:timing`, 1), 0.9, 0.065),
    articulation: clamp01(lerp(previous.articulation, articulationTarget, 0.18) + signedNoise(seed, `${key}:articulation`, 0.012)),
    brightnessDrift: correlatedDrift(previous.brightnessDrift, brightnessTarget, signedNoise(seed, `${key}:brightness`, 1), 0.88, 0.075),
    densityDrift: correlatedDrift(previous.densityDrift, densityTarget, signedNoise(seed, `${key}:density`, 1), 0.9, 0.065),
    historyInfluence,
  };
}

function normalizeSpec(spec: CompositionSpec): CompositionSpec {
  const bars = Math.max(4, Math.min(64, Math.round(spec.bars)));
  const beatsPerBar = Math.max(2, Math.min(7, Math.round(spec.beatsPerBar)));
  const form = spec.form.length > 0 ? [...spec.form] : ['A', 'A′', 'B', 'A″'];
  return {
    ...spec,
    bpm: Math.max(40, Math.min(180, Math.round(spec.bpm))),
    bars,
    beatsPerBar,
    tonic: TONIC_PC[spec.tonic] === undefined ? 'C' : spec.tonic,
    form,
    invariants: Array.isArray(spec.invariants) && spec.invariants.length > 0
      ? spec.invariants.filter((invariant) => invariant.trim().length > 0)
      : ['Motif remains recoverable', 'Primary pulse remains legible', 'Ending returns to a low-pressure state'],
    motif: spec.motif.length > 0 ? spec.motif.map((degree) => mod(Math.round(degree), 7)) : [0, 2, 4, 2, 3, 1, 0, 4],
    energyArc: form.map((_, index) => clamp01(spec.energyArc[index] ?? 0.5)),
  };
}

function operationsFor(
  transformation: TransformationKind,
  sectionIndex: number,
  targetEnergy: number,
  currentEnergy: number,
  variant: number,
): TransformationOperation[] {
  if (transformation === 'recall') {
    return variant === 0
      ? ['motif-recall', targetEnergy < currentEnergy ? 'spectral-closing' : 'transpose']
      : ['motif-recall', 'density-contraction'];
  }
  if (transformation === 'develop') {
    return variant === 0
      ? ['fragment', 'rhythmic-displacement', targetEnergy >= currentEnergy ? 'density-expansion' : 'density-contraction']
      : ['augment', 'motif-fusion', sectionIndex % 2 === 0 ? 'transpose' : 'diminish'];
  }
  return variant === 0
    ? ['invert', 'reharmonize', 'register-shift', targetEnergy >= currentEnergy ? 'spectral-opening' : 'spectral-closing']
    : ['reharmonize', 'rhythmic-displacement', 'register-shift'];
}

function progressionFor(spec: CompositionSpec, sectionIndex: number, transformation: TransformationKind): number[] {
  const bank = PROGRESSIONS[spec.style];
  const source = [...(bank[sectionIndex % bank.length] ?? bank[0]!)];
  if (transformation === 'develop') return [...source.slice(1), source[0]!];
  if (transformation === 'contrast') return source.map((degree, index) => mod(6 - degree + (index % 2), 7));
  return source;
}

function transformMotif(motif: number[], transformation: TransformationKind, sectionIndex: number, variant: number): number[] {
  if (transformation === 'recall') {
    return motif.map((degree, index) => mod(degree + (sectionIndex > 0 && index % 4 === 3 ? 1 : 0) + variant, 7));
  }
  if (transformation === 'develop') {
    const rotate = (sectionIndex + variant) % motif.length;
    const shifted = [...motif.slice(rotate), ...motif.slice(0, rotate)];
    return shifted.map((degree, index) => mod(degree + (index % (variant === 0 ? 3 : 4) === 0 ? 1 : 0), 7));
  }
  const anchor = motif[0] ?? 0;
  const inverted = [...motif].reverse().map((degree) => mod(anchor - (degree - anchor), 7));
  return variant === 0 ? inverted : inverted.map((degree, index) => mod(degree + (index % 2), 7));
}

function trajectoryRole(label: string, index: number, length: number): TrajectoryRole {
  const upper = label.toUpperCase();
  if (upper.includes('BUILD') || upper.includes('CLIMAX') || upper === 'B') return 'intensify';
  if (upper.includes('RETURN') || upper.includes('CODA') || index === length - 1 || upper.includes('″')) return 'resolve';
  return 'develop';
}

function trajectoryGoalText(role: TrajectoryRole): string {
  return role === 'intensify'
    ? 'Increase contrast and energy while preserving a recoverable path through K.'
    : role === 'resolve'
      ? 'Reduce unresolved pressure and make the preserved identity plainly recoverable.'
      : 'Develop the material without exhausting useful future transitions.';
}

function evaluationContext(
  spec: CompositionSpec,
  sectionIndex: number,
  sectionLabel: string,
  role: TrajectoryRole,
  history: MusicalHistorySummary,
): EvaluationContext {
  return {
    trajectoryRole: role,
    sectionLabel,
    isFinalSection: sectionIndex === spec.form.length - 1,
    sectionIndex,
    sectionCount: spec.form.length,
    targetEnergy: clamp01(spec.energyArc[sectionIndex] ?? 0.5),
    history,
  };
}

function transformationPrior(role: TrajectoryRole, transformation: TransformationKind): number {
  if (role === 'resolve') return transformation === 'recall' ? 1 : transformation === 'develop' ? 0.62 : 0.38;
  if (role === 'intensify') return transformation === 'contrast' ? 1 : transformation === 'develop' ? 0.84 : 0.42;
  return transformation === 'develop' ? 1 : 0.68;
}

function rawHeadroom(planes: MusicalPlanes): number {
  const load = planes.energetic.energy * 0.28
    + planes.energetic.density * 0.27
    + planes.spectral.spectralWidth * 0.22
    + planes.spectral.harmonicLoad * 0.15
    + Math.max(0, planes.tonal.register - 72) / 80;
  return clamp01(1 - load);
}

function describeChanges(current: MusicalPlanes, next: MusicalPlanes, operations: TransformationOperation[]): string[] {
  const changes = [`Operations: ${operations.join(', ')}`];
  const energyDelta = next.energetic.energy - current.energetic.energy;
  const densityDelta = next.energetic.density - current.energetic.density;
  const registerDelta = next.tonal.register - current.tonal.register;
  changes.push(`${energyDelta >= 0 ? 'Energy rises' : 'Energy falls'} ${Math.abs(Math.round(energyDelta * 100))} points.`);
  changes.push(`${densityDelta >= 0 ? 'Density expands' : 'Density contracts'} ${Math.abs(Math.round(densityDelta * 100))} points.`);
  if (Math.abs(registerDelta) >= 2) changes.push(`Register ${registerDelta > 0 ? 'rises' : 'falls'} about ${Math.abs(Math.round(registerDelta))} semitones.`);
  changes.push(`Motif identity projects to ${Math.round(next.structural.motifIdentity * 100)}%.`);
  return changes;
}

function describeRationale(
  evaluation: EvaluationResult,
  futureSpace: AccessibleFutureEstimate,
  role: TrajectoryRole,
): string[] {
  const strongest = Object.entries(evaluation.metrics.coherenceComponents)
    .sort(([, a], [, b]) => b - a)[0];
  return [
    `${Math.round(evaluation.trajectoryFit * 100)}% fit to the local ${role} trajectory role.`,
    strongest ? `${humanize(strongest[0])} is the strongest Cₓ contributor at ${Math.round(strongest[1] * 100)}%.` : 'Coherence is distributed across musical planes.',
    `${futureSpace.viable} of ${futureSpace.total} sampled next states remain inside hard K boundaries.`,
  ];
}

function stateVector(state: MusicalPlanes): number[] {
  return [
    state.tonal.harmonicRegion / 6,
    state.tonal.harmonicTension,
    state.tonal.tonalStability,
    state.tonal.register / 96,
    state.temporal.rhythmicActivity,
    state.temporal.pulseLegibility,
    state.energetic.energy,
    state.energetic.density,
    state.spectral.spectralWidth,
    state.structural.motifIdentity,
  ];
}

function sequenceSimilarity(source: number[], candidate: number[]): number {
  if (source.length === 0 || candidate.length === 0) return 0;
  const sourceIntervals = source.map((value, index) => mod(value - source[mod(index - 1, source.length)]!, 7));
  const candidateIntervals = candidate.map((value, index) => mod(value - candidate[mod(index - 1, candidate.length)]!, 7));
  const length = Math.min(sourceIntervals.length, candidateIntervals.length);
  let best = 0;
  for (let rotation = 0; rotation < length; rotation++) {
    let score = 0;
    for (let index = 0; index < length; index++) {
      const distance = circularDistance(sourceIntervals[index]!, candidateIntervals[(index + rotation) % length]!, 7);
      score += 1 - distance;
    }
    best = Math.max(best, score / Math.max(1, length));
  }
  return clamp01(best);
}

function chordMidi(tonic: string, mode: MusicalMode, degree: number, octave: number): number[] {
  const scale = MODE_INTERVALS[mode];
  return [0, 2, 4].map((offset) => {
    const scaleIndex = degree + offset;
    const octaveOffset = Math.floor(scaleIndex / 7) * 12;
    const interval = scale[mod(scaleIndex, 7)] ?? 0;
    return 12 * (octave + 1) + (TONIC_PC[tonic] ?? 0) + interval + octaveOffset;
  });
}

function degreeMidi(tonic: string, mode: MusicalMode, degree: number, octave: number): number {
  return 12 * (octave + 1) + (TONIC_PC[tonic] ?? 0) + (MODE_INTERVALS[mode][mod(degree, 7)] ?? 0);
}

function chordName(tonic: string, mode: MusicalMode, degree: number): string {
  const notes = chordMidi(tonic, mode, degree, 3);
  const rootPc = mod(notes[0]!, 12);
  const third = mod(notes[1]! - notes[0]!, 12);
  const fifth = mod(notes[2]! - notes[0]!, 12);
  const names = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const quality = third === 3 && fifth === 7 ? 'm' : third === 3 && fifth === 6 ? '°' : '';
  return `${names[rootPc]}${quality}`;
}

function chordTension(degree: number, sectionIndex: number, sectionCount: number): number {
  const degreeTension = [0.16, 0.5, 0.38, 0.3, 0.82, 0.44, 0.72][mod(degree, 7)] ?? 0.5;
  return clamp01(degreeTension + sectionIndex / Math.max(sectionCount - 1, 1) * 0.08);
}

function distributeBars(bars: number, sectionCount: number): number[] {
  const base = Math.floor(bars / sectionCount);
  let remainder = bars % sectionCount;
  return Array.from({ length: sectionCount }, () => base + (remainder-- > 0 ? 1 : 0));
}

function openingAccessibleFutures(decisions: CanonDecision[]): number {
  const first = decisions[0];
  return first ? average(first.candidates.map((candidate) => candidate.futureSpace.score)) : 0.7;
}

function historySummaryText(
  transformationRun: number,
  densityTrend: number,
  tensionTrend: number,
  unresolvedTension: number,
  beatsPerBar: number,
): string[] {
  return [
    transformationRun > 1 ? `${transformationRun} repeated transformation classes in sequence.` : 'Transformation history remains varied.',
    `${trendLabel(densityTrend)} density; ${trendLabel(tensionTrend)} tension over the recent window.`,
    unresolvedTension > 0.65 ? 'Substantial unresolved tension remains in memory.' : 'Unresolved tension remains recoverable.',
    `History window follows ${beatsPerBar}-beat bars.`,
  ];
}

function constraintLabel(constraints: MusicalConstraint[], id: string): string {
  return constraints.find((constraint) => constraint.id === id)?.label ?? id;
}

function pairwiseDiversity(vectors: number[][]): number {
  if (vectors.length < 2) return vectors.length === 1 ? 0.2 : 0;
  let total = 0;
  let pairs = 0;
  for (let left = 0; left < vectors.length; left++) {
    for (let right = left + 1; right < vectors.length; right++) {
      total += vectorDistance(vectors[left]!, vectors[right]!);
      pairs++;
    }
  }
  return clamp01(total / Math.max(1, pairs));
}

function vectorDistance(left: number[], right: number[]): number {
  const length = Math.min(left.length, right.length);
  if (length === 0) return 0;
  let sum = 0;
  for (let index = 0; index < length; index++) sum += Math.pow((left[index] ?? 0) - (right[index] ?? 0), 2);
  return clamp01(Math.sqrt(sum / length));
}

function weightedAverage<T extends object>(values: T, weights: Record<keyof T, number>): number {
  let total = 0;
  let weightTotal = 0;
  for (const key of Object.keys(values) as (keyof T)[]) {
    const weight = weights[key] ?? 0;
    total += (values[key] as number) * weight;
    weightTotal += weight;
  }
  return clamp01(weightTotal > 0 ? total / weightTotal : 0);
}

function trend(values: number[]): number {
  if (values.length < 2) return 0;
  const half = Math.max(1, Math.floor(values.length / 2));
  return clampSigned(average(values.slice(half)) - average(values.slice(0, half)));
}

function weightedRecent(values: number[]): number {
  if (values.length === 0) return 0;
  let total = 0;
  let weights = 0;
  values.forEach((value, index) => {
    const weight = index + 1;
    total += value * weight;
    weights += weight;
  });
  return clamp01(total / Math.max(1, weights));
}

function persistence(values: number[], range: number): number {
  if (values.length < 2) return 1;
  return clamp01(1 - (Math.max(...values) - Math.min(...values)) / Math.max(0.001, range));
}

function trailingRun(values: TransformationKind[]): number {
  if (values.length === 0) return 0;
  const last = values[values.length - 1];
  let count = 0;
  for (let index = values.length - 1; index >= 0 && values[index] === last; index--) count++;
  return count;
}

function trendLabel(value: number): string {
  return value > 0.05 ? 'rising' : value < -0.05 ? 'falling' : 'stable';
}

function signedNoise(seed: string, key: string, amount: number): number {
  const value = unitNoise(seed, key);
  return (value * 2 - 1) * amount;
}

function unitNoise(seed: string, key: string): number {
  return (hashString(`${seed}:${key}`) >>> 0) / 4294967295;
}

function correlatedDrift(
  previous: number,
  target: number,
  innovation: number,
  persistence: number,
  innovationWeight: number,
): number {
  return clampSigned(
    previous * clamp01(persistence)
    + target * (1 - clamp01(persistence))
    + innovation * innovationWeight,
  );
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function fit(value: number, target: number, span: number): number {
  return clamp01(1 - Math.abs(value - target) / Math.max(0.001, span));
}

function normalizedGap(value: number, target: number, span: number): number {
  return clamp01(Math.abs(value - target) / Math.max(0.001, span));
}

function circularDistance(left: number, right: number, modulus: number): number {
  const raw = Math.abs(mod(left, modulus) - mod(right, modulus));
  return Math.min(raw, modulus - raw) / Math.max(1, Math.floor(modulus / 2));
}

function average(values: number[]): number {
  return values.length > 0 ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

function unique<T>(values: T[]): T[] { return [...new Set(values)]; }
function uniqueNumbers(values: number[]): number[] { return [...new Set(values)]; }

function humanize(value: string): string {
  return value.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function smoothstep(value: number): number {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

function clamp01(value: number): number { return Math.max(0, Math.min(1, value)); }
function clampSigned(value: number): number { return Math.max(-1, Math.min(1, value)); }
function clampRange(value: number, min: number, max: number): number { return Math.max(min, Math.min(max, value)); }
function mod(value: number, divisor: number): number { return ((value % divisor) + divisor) % divisor; }
function modFloat(value: number, divisor: number): number { return ((value % divisor) + divisor) % divisor; }
