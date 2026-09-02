import { useEffect, useMemo, useState } from 'react';
import { dampPresentationState, presentationStateAtBeat } from '../../composition/composer';
import type { CompositionPlan, MusicalPresentationState } from '../../types/composition';

export const VISUAL_DAMPING_MS = 190;

interface VisualState {
  planId: string;
  state: MusicalPresentationState;
  updatedAt: number;
}

/**
 * Display-only inertia. Canonical plan snapshots remain immutable and exports
 * never contain this damped state.
 */
export function useVisualPresentationState(
  plan: CompositionPlan,
  beat: number,
  isPlaying: boolean,
): MusicalPresentationState {
  const target = useMemo(() => presentationStateAtBeat(plan, beat), [plan, beat]);
  const [visual, setVisual] = useState<VisualState>(() => ({
    planId: plan.id,
    state: target,
    updatedAt: performance.now(),
  }));

  useEffect(() => {
    if (!isPlaying) return;
    const next = presentationStateAtBeat(plan, beat);
    const now = performance.now();
    setVisual((previous) => {
      const discontinuity = previous.planId !== plan.id
        || next.beat < previous.state.beat
        || Math.abs(next.beat - previous.state.beat) > 0.75;
      if (discontinuity) return { planId: plan.id, state: next, updatedAt: now };
      const elapsed = Math.min(80, Math.max(1, now - previous.updatedAt));
      const alpha = 1 - Math.exp(-elapsed / VISUAL_DAMPING_MS);
      return {
        planId: plan.id,
        state: dampPresentationState(previous.state, next, alpha),
        updatedAt: now,
      };
    });
  }, [beat, isPlaying, plan]);

  if (!isPlaying || visual.planId !== plan.id) return target;
  return visual.state;
}
