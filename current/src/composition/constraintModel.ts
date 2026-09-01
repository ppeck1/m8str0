import type {
  ConstraintEvaluation,
  ConstraintMetric,
  ConstraintStatus,
  InvariantEvaluation,
  MusicalConstraint,
  MusicalPlane,
  OperationalInvariant,
  ProjectionObservability,
  TrajectoryRole,
  CompositionSpec,
} from '../types/composition';

export interface ConstraintValues {
  motifIdentity: number;
  pulseLegibility: number;
  tonalStability: number;
  density: number;
  spectralWidth: number;
  headroom: number;
  pressure: number;
  formPosition: number;
  tension: number;
  rhythmicActivity: number;
}

export interface ConstraintContext {
  trajectoryRole: TrajectoryRole;
  sectionLabel: string;
  isFinalSection: boolean;
}

export interface ConstraintSetEvaluation {
  evaluations: ConstraintEvaluation[];
  pressure: number;
  satisfaction: number;
  hardViolationCount: number;
}

export function buildOperationalModel(spec: CompositionSpec): {
  invariants: OperationalInvariant[];
  constraints: MusicalConstraint[];
} {
  const invariants: OperationalInvariant[] = [];
  const constraints: MusicalConstraint[] = [];

  spec.invariants.forEach((label, index) => {
    const invariantId = `invariant-${index}`;
    const parsed = constraintsForText(label, invariantId);
    invariants.push({
      id: invariantId,
      label,
      description: parsed.length > 0
        ? 'Operationalized from the editable preserved-invariant text.'
        : 'Structural invariant retained for human review; it is not forced into a numeric proxy.',
      kind: parsed.length > 0 ? 'measurable' : 'structural',
      plane: parsed[0]?.plane ?? inferPlane(label),
      constraintIds: parsed.map((constraint) => constraint.id),
    });
    constraints.push(...parsed);
  });

  constraints.push(...goalConstraints(spec.goal));
  constraints.push(
    {
      id: 'feasible-density-ceiling',
      label: 'Feasible density ceiling',
      description: 'Prevents the renderer and musical texture from becoming uniformly saturated.',
      metric: 'density', plane: 'energetic', scope: 'always', max: 0.94,
      weight: 0.72, hard: true,
    },
    {
      id: 'feasible-headroom-floor',
      label: 'Minimum spectral headroom',
      description: 'Keeps a small but real margin before full energetic and spectral loading.',
      metric: 'headroom', plane: 'spectral', scope: 'always', min: 0.14,
      weight: 0.84, hard: true,
    },
  );

  return { invariants, constraints: dedupeConstraints(constraints) };
}

export function evaluateConstraintSet(
  constraints: MusicalConstraint[],
  values: ConstraintValues,
  context: ConstraintContext,
): ConstraintSetEvaluation {
  const evaluations = constraints.map((constraint) => evaluateConstraint(constraint, values, context));
  const active = evaluations.filter((evaluation) => evaluation.active);
  const byId = new Map(constraints.map((constraint) => [constraint.id, constraint]));
  let weightedBurden = 0;
  let weightedSatisfaction = 0;
  let totalWeight = 0;

  for (const evaluation of active) {
    const weight = byId.get(evaluation.constraintId)?.weight ?? 1;
    const burden = evaluation.status === 'violated'
      ? clamp01(0.68 + evaluation.distance * 2)
      : evaluation.status === 'at-risk'
        ? 0.34
        : clamp01(0.08 - Math.max(0, evaluation.margin ?? 0)) * 0.25;
    weightedBurden += burden * weight;
    weightedSatisfaction += evaluation.satisfaction * weight;
    totalWeight += weight;
  }

  return {
    evaluations,
    pressure: totalWeight > 0 ? clamp01(weightedBurden / totalWeight) : 0,
    satisfaction: totalWeight > 0 ? clamp01(weightedSatisfaction / totalWeight) : 1,
    hardViolationCount: evaluations.filter((evaluation) => evaluation.hardViolation).length,
  };
}

export function evaluateInvariants(
  invariants: OperationalInvariant[],
  constraintEvaluations: ConstraintEvaluation[],
): InvariantEvaluation[] {
  const evaluationById = new Map(constraintEvaluations.map((evaluation) => [evaluation.constraintId, evaluation]));
  return invariants.map((invariant) => {
    const related = invariant.constraintIds
      .map((id) => evaluationById.get(id))
      .filter((evaluation): evaluation is ConstraintEvaluation => Boolean(evaluation));
    const active = related.filter((evaluation) => evaluation.active);

    if (invariant.kind === 'structural' || related.length === 0) {
      return {
        invariantId: invariant.id,
        status: 'inactive',
        relatedConstraintIds: invariant.constraintIds,
        note: 'Structural invariant retained for listening and human review; no false numeric score is assigned.',
      };
    }
    if (active.length === 0) {
      return {
        invariantId: invariant.id,
        status: 'inactive',
        relatedConstraintIds: invariant.constraintIds,
        note: 'This invariant is evaluated in a later structural region.',
      };
    }

    const status = active.some((evaluation) => evaluation.status === 'violated')
      ? 'violated'
      : active.some((evaluation) => evaluation.status === 'at-risk')
        ? 'at-risk'
        : 'satisfied';
    const numeric = active.filter((evaluation) => evaluation.currentValue !== undefined);
    const margins = active.flatMap((evaluation) => evaluation.margin === undefined ? [] : [evaluation.margin]);
    return {
      invariantId: invariant.id,
      status,
      currentValue: numeric.length > 0
        ? numeric.reduce((sum, evaluation) => sum + (evaluation.currentValue ?? 0), 0) / numeric.length
        : undefined,
      targetLabel: active.map((evaluation) => evaluation.targetLabel).join(' · '),
      margin: margins.length > 0 ? Math.min(...margins) : undefined,
      relatedConstraintIds: invariant.constraintIds,
      note: status === 'satisfied'
        ? 'Active measurements remain inside K.'
        : status === 'at-risk'
          ? 'The trajectory is approaching an active boundary.'
          : 'At least one active hard or soft boundary is crossed.',
    };
  });
}

export function projectionObservability(): ProjectionObservability[] {
  return [
    {
      id: 'score', label: 'Score projection', lossEstimate: 0.28,
      preserves: ['voice identity', 'pitch', 'duration', 'section ownership'],
      obscures: ['synthesis detail', 'continuous state', 'constraint rationale'],
      caveat: 'L_P is a diagnostic proxy for what this view omits, not a universal information metric.',
    },
    {
      id: 'midi', label: 'MIDI projection', lossEstimate: 0.42,
      preserves: ['note timing', 'pitch', 'velocity', 'voice tracks'],
      obscures: ['timbre', 'spectral motion', 'CANON state', 'history'],
      caveat: 'High note fidelity does not imply timbral or structural completeness.',
    },
    {
      id: 'waveform', label: 'Waveform projection', lossEstimate: 0.58,
      preserves: ['rendered acoustic amplitude', 'timing', 'combined timbre'],
      obscures: ['explicit harmony', 'form labels', 'candidate space', 'invariants'],
      caveat: 'Acoustically faithful, structurally implicit.',
    },
    {
      id: 'spectrum', label: 'Spectral projection', lossEstimate: 0.64,
      preserves: ['frequency distribution', 'brightness', 'harmonic load'],
      obscures: ['motif identity', 'formal role', 'reachable futures'],
      caveat: 'Useful for spectral state, incomplete for compositional intent.',
    },
    {
      id: 'canon-state', label: 'CANON state projection', lossEstimate: 0.34,
      preserves: ['constraints', 'history summary', 'trajectory fit', 'candidate viability'],
      obscures: ['the sound itself', 'microtimbral detail'],
      caveat: 'Structurally visible, explicitly not an audio representation.',
    },
  ];
}

function evaluateConstraint(
  constraint: MusicalConstraint,
  values: ConstraintValues,
  context: ConstraintContext,
): ConstraintEvaluation {
  const active = isScopeActive(constraint.scope, context);
  const currentValue = values[constraint.metric];
  const tolerance = Math.max(0.02, constraint.tolerance ?? 0.1);
  const targetLabel = formatBoundary(constraint);
  if (!active) {
    return {
      constraintId: constraint.id,
      status: 'inactive', active: false, currentValue, targetLabel,
      distance: 0, satisfaction: 1, hardViolation: false,
    };
  }

  let margin = 1;
  if (constraint.min !== undefined) margin = currentValue - constraint.min;
  if (constraint.max !== undefined) margin = Math.min(margin, constraint.max - currentValue);
  if (constraint.target !== undefined) margin = tolerance - Math.abs(currentValue - constraint.target);
  const distance = Math.max(0, -margin);
  const riskBand = Math.max(0.045, tolerance * 0.5);
  const status: ConstraintStatus = margin < 0 ? 'violated' : margin < riskBand ? 'at-risk' : 'satisfied';
  const satisfaction = margin < 0
    ? clamp01(1 - distance / Math.max(tolerance, 0.08))
    : status === 'at-risk'
      ? 0.72 + 0.28 * clamp01(margin / riskBand)
      : 1;

  return {
    constraintId: constraint.id,
    status,
    active: true,
    currentValue,
    targetLabel,
    margin,
    distance,
    satisfaction,
    hardViolation: constraint.hard && status === 'violated',
    correctionOpportunity: status === 'satisfied' ? undefined : correctionFor(constraint.metric),
  };
}

function constraintsForText(label: string, invariantId: string): MusicalConstraint[] {
  const text = label.toLowerCase();
  const result: MusicalConstraint[] = [];
  const add = (suffix: string, constraint: Omit<MusicalConstraint, 'id' | 'sourceInvariantId'>) => {
    result.push({ ...constraint, id: `${invariantId}-${suffix}`, sourceInvariantId: invariantId });
  };

  if (/motif|contour|figure|identity|recover/.test(text)) {
    add('motif', {
      label: 'Motif recoverability floor', description: 'The transformed motif must remain recognizably related to the preserved material.',
      metric: 'motifIdentity', plane: 'structural', scope: 'always', min: 0.54, tolerance: 0.12, weight: 1, hard: true,
    });
  }
  if (/pulse|meter|rhythm|four-beat/.test(text)) {
    add('pulse', {
      label: 'Pulse legibility floor', description: 'Rhythmic activity may vary while the primary metrical reference remains audible.',
      metric: 'pulseLegibility', plane: 'temporal', scope: 'always', min: 0.42, tolerance: 0.12, weight: 0.94, hard: true,
    });
  }
  if (/headroom/.test(text)) {
    add('headroom', {
      label: 'Preferred headroom floor', description: 'Spectral and energetic load should preserve the requested compositional margin.',
      metric: 'headroom', plane: 'spectral', scope: 'always', min: 0.28, tolerance: 0.1, weight: 0.92, hard: true,
    });
  }
  if (/density.*satur|below saturation|perceptual space/.test(text)) {
    add('density', {
      label: 'Density saturation ceiling', description: 'The texture must retain perceptual separation among active layers.',
      metric: 'density', plane: 'energetic', scope: 'always', max: 0.8, tolerance: 0.12, weight: 0.9, hard: true,
    });
  }
  if (/home|tonic|bass preserves|tonal center/.test(text)) {
    add('tonal', {
      label: 'Tonal-reference floor', description: 'The declared tonic or harmonic region must remain perceptible.',
      metric: 'tonalStability', plane: 'tonal', scope: 'always', min: 0.5, tolerance: 0.14, weight: 0.88, hard: true,
    });
  }
  if (/(final|ending|coda|return).*(pressure|tension|quiet|release)|releases pressure|restores low tension/.test(text)) {
    add('resolution', {
      label: 'Final pressure ceiling', description: 'The final formal region must restore the requested low-pressure condition.',
      metric: 'pressure', plane: 'structural', scope: 'final-section', max: 0.48, tolerance: 0.14, weight: 1, hard: true,
    });
  }
  if (/climax.*late|late-form|intended late/.test(text)) {
    add('climax', {
      label: 'Late-form climax target', description: 'Intensification should occur in the intended late region of the form.',
      metric: 'formPosition', plane: 'structural', scope: 'climax', target: 0.74, tolerance: 0.25, weight: 0.86, hard: true,
    });
  }
  if (/silence/.test(text)) {
    add('space', {
      label: 'Rhythmic-space ceiling', description: 'Activity is bounded so silence can retain a structural role.',
      metric: 'rhythmicActivity', plane: 'temporal', scope: 'non-final', max: 0.76, tolerance: 0.14, weight: 0.72, hard: false,
    });
  }

  return result;
}

function goalConstraints(goal: string): MusicalConstraint[] {
  const text = goal.toLowerCase();
  const constraints: MusicalConstraint[] = [];
  if (/return|quiet|resolve|recover/.test(text)) {
    constraints.push({
      id: 'goal-final-resolution', label: 'Goal: recoverable ending',
      description: 'The preserved goal requests a return or resolution in the final region.',
      metric: 'pressure', plane: 'structural', scope: 'final-section', max: 0.54,
      tolerance: 0.16, weight: 0.72, hard: false,
    });
  }
  if (/stable tonal|tonal center|recognizable/.test(text)) {
    constraints.push({
      id: 'goal-tonal-reference', label: 'Goal: tonal reference',
      description: 'The preserved goal requires an audible reference to the declared tonal center.',
      metric: 'tonalStability', plane: 'tonal', scope: 'always', min: 0.46,
      tolerance: 0.16, weight: 0.66, hard: false,
    });
  }
  if (/space|patient|slow spectral/.test(text)) {
    constraints.push({
      id: 'goal-perceptual-space', label: 'Goal: perceptual space',
      description: 'The preserved goal favors separation instead of continuous saturation.',
      metric: 'density', plane: 'energetic', scope: 'always', max: 0.84,
      tolerance: 0.14, weight: 0.62, hard: false,
    });
  }
  return constraints;
}

function inferPlane(label: string): MusicalPlane {
  const text = label.toLowerCase();
  if (/tonic|home|bass|harmon/.test(text)) return 'tonal';
  if (/pulse|meter|rhythm|silence/.test(text)) return 'temporal';
  if (/density|pressure|energy/.test(text)) return 'energetic';
  if (/spectral|headroom|bright/.test(text)) return 'spectral';
  return 'structural';
}

function isScopeActive(scope: MusicalConstraint['scope'], context: ConstraintContext): boolean {
  if (scope === 'always') return true;
  if (scope === 'final-section') return context.isFinalSection;
  if (scope === 'non-final') return !context.isFinalSection;
  return context.trajectoryRole === 'intensify';
}

function formatBoundary(constraint: MusicalConstraint): string {
  if (constraint.min !== undefined) return `≥ ${Math.round(constraint.min * 100)}%`;
  if (constraint.max !== undefined) return `≤ ${Math.round(constraint.max * 100)}%`;
  if (constraint.target !== undefined) return `${Math.round(constraint.target * 100)}% ± ${Math.round((constraint.tolerance ?? 0.1) * 100)}%`;
  return 'structural review';
}

function correctionFor(metric: ConstraintMetric): string {
  const corrections: Record<ConstraintMetric, string> = {
    motifIdentity: 'Retain the motif rhythm or one anchor interval.',
    pulseLegibility: 'Restore a clear metrical onset in the pulse or bass voice.',
    tonalStability: 'Reintroduce the tonic, bass reference, or a nearby harmonic region.',
    density: 'Remove or shorten one active layer.',
    spectralWidth: 'Narrow the upper register or filter one layer.',
    headroom: 'Thin density, register span, or spectral brightness.',
    pressure: 'Resolve harmonic tension or reduce corrective load.',
    formPosition: 'Move this structural event toward its intended formal region.',
    tension: 'Adjust harmonic region or delay the dominant-function material.',
    rhythmicActivity: 'Create a rest or consolidate repeated attacks.',
  };
  return corrections[metric];
}

function dedupeConstraints(constraints: MusicalConstraint[]): MusicalConstraint[] {
  const seen = new Set<string>();
  return constraints.filter((constraint) => {
    if (seen.has(constraint.id)) return false;
    seen.add(constraint.id);
    return true;
  });
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}
