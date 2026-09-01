import { generateComposition, stateAtBeat } from '../src/composition/composer';
import { COMPOSITION_EXAMPLES, copyExample } from '../src/composition/examples';
import { buildCompositionMidi } from '../src/composition/compositionExport';
import { normalizePatch } from '../src/persistence/patchSchema';
import type { CanonMetrics, CompositionPlan, CompositionSpec } from '../src/types/composition';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function stableProjection(plan: CompositionPlan): string {
  const { generatedAt: _generatedAt, ...stable } = plan;
  return JSON.stringify(stable);
}

function allMetricValues(metrics: CanonMetrics): number[] {
  return [
    metrics.coherence,
    metrics.accessibleFutures,
    metrics.headroom,
    metrics.pressure,
    metrics.mismatchGradient,
    metrics.novelty,
    ...Object.values(metrics.coherenceComponents),
    ...Object.values(metrics.mismatchComponents),
  ];
}

function containsForbiddenVisualKey(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  if (Array.isArray(value)) return value.some(containsForbiddenVisualKey);
  return Object.entries(value).some(([key, nested]) => {
    return ['color', 'theme', 'palette', 'background'].includes(key.toLowerCase())
      || containsForbiddenVisualKey(nested);
  });
}

for (const example of COMPOSITION_EXAMPLES) {
  const first = generateComposition(example);
  const second = generateComposition(example);

  assert(stableProjection(first) === stableProjection(second), `${example.title} is not deterministic.`);
  assert(first.schemaVersion === 'm8str0.plan.v2', `${example.title} did not produce plan schema v2.`);
  assert(first.durationBeats === example.bars * example.beatsPerBar, `${example.title} has the wrong duration.`);
  assert(first.sections.length === example.form.length, `${example.title} has the wrong section count.`);
  assert(first.phrases.length > 1, `${example.title} has no explicit phrase structure.`);
  assert(first.constraints.length >= 2, `${example.title} has no explicit K constraint set.`);
  assert(first.invariants.length === example.invariants.length, `${example.title} did not operationalize all invariants.`);
  assert(new Set(first.events.map((event) => event.voice)).size === 4, `${example.title} does not render all four voices.`);
  assert(first.events.every((event) => event.startBeat >= 0 && event.startBeat + event.durationBeats <= first.durationBeats + 0.001), `${example.title} contains an out-of-range event.`);
  assert(first.decisions.every((decision) => decision.candidates.length === 3), `${example.title} does not expose three candidate futures.`);
  assert(first.decisions.every((decision) => decision.candidates.filter((candidate) => candidate.selected).length === 1), `${example.title} has an ambiguous selected future.`);
  assert(first.decisions.every((decision) => {
    const viable = decision.candidates.filter((candidate) => !candidate.constraintEvaluations.some((evaluation) => evaluation.hardViolation));
    const selected = decision.candidates.find((candidate) => candidate.selected);
    return viable.length === 0 || Boolean(selected && viable.includes(selected));
  }), `${example.title} auto-selected a hard-invalid candidate despite a viable alternative.`);
  assert(first.decisions.every((decision) => decision.candidates.every((candidate) => {
    return candidate.futureSpace.total === 6
      && candidate.futureSpace.viable + candidate.futureSpace.constrainedOut === candidate.futureSpace.total;
  })), `${example.title} has an incoherent reachable-future estimate.`);
  assert(first.states.every((state) => allMetricValues(state.metrics).every((value) => Number.isFinite(value) && value >= 0 && value <= 1)), `${example.title} produced an unbounded CANON metric.`);
  assert(first.states.every((state) => Object.values(state.phase).every((value) => value >= 0 && value <= 1)), `${example.title} produced an unbounded phase.`);
  assert(first.states.some((state) => Math.abs(state.phase.beat - 0.5) < 0.001), `${example.title} stored beat phase only at zero.`);
  assert(first.states.some((state) => Math.abs(state.phase.phrase - state.phase.section) > 0.05), `${example.title} does not distinguish phrase phase from section phase.`);
  assert(first.states.every((state) => state.cadence.beat > state.cadence.bar && state.cadence.form > 0), `${example.title} has invalid cadence hierarchy ω.`);
  assert(first.states.every((state) => state.history.summary.length > 0), `${example.title} is missing history H.`);
  assert(first.states.every((state) => state.constraintEvaluations.length === first.constraints.length), `${example.title} does not evaluate all K constraints.`);
  assert(first.states.every((state) => state.invariantEvaluations.length === first.invariants.length), `${example.title} does not report invariant status.`);
  assert(!containsForbiddenVisualKey({ sections: first.sections, spec: first.spec }), `${example.title} carries a song-owned visual theme.`);

  const liveState = stateAtBeat(first, 2.25);
  assert(Math.abs(liveState.phase.beat - 0.25) < 0.001, `${example.title} live beat phase disagrees with the playhead.`);
  assert(Math.abs(liveState.phase.bar - 2.25 / example.beatsPerBar) < 0.001, `${example.title} live bar phase disagrees with the playhead.`);

  const midi = buildCompositionMidi(first);
  assert(String.fromCharCode(...midi.slice(0, 4)) === 'MThd', `${example.title} did not produce a valid MIDI header.`);

  const decision = first.decisions[0];
  if (decision) {
    const selected = decision.candidates.find((candidate) => candidate.selected)!;
    const alternative = decision.candidates.find((candidate) => candidate.transformation !== selected.transformation)!;
    const override = { [decision.id]: alternative.transformation };
    const overridden = generateComposition(example, override);
    const overriddenAgain = generateComposition(example, override);
    assert(stableProjection(overridden) === stableProjection(overriddenAgain), `${example.title} override is not deterministic.`);
    assert(overridden.decisions[0]?.candidates.find((candidate) => candidate.selected)?.transformation === alternative.transformation, `${example.title} did not honor a candidate override.`);
    const beforeBoundary = first.states.filter((state) => state.beat < decision.atBeat);
    const overriddenBeforeBoundary = overridden.states.filter((state) => state.beat < decision.atBeat);
    assert(JSON.stringify(beforeBoundary) === JSON.stringify(overriddenBeforeBoundary), `${example.title} override altered upstream history.`);
    assert(JSON.stringify(first.states.filter((state) => state.beat >= decision.atBeat)) !== JSON.stringify(overridden.states.filter((state) => state.beat >= decision.atBeat)), `${example.title} override did not propagate downstream.`);
  }
}

const governanceSpec: CompositionSpec = {
  ...copyExample(COMPOSITION_EXAMPLES[0]!),
  id: 'governance-pressure-test',
  seed: 'governance-pressure-test',
  energyArc: [0.32, 0.82, 0.55, 0.26],
  invariants: [
    'Motif remains recoverable',
    'Primary pulse remains legible',
    'Spectral headroom remains above threshold',
    'Final section returns to low pressure',
  ],
};
const governancePlan = generateComposition(governanceSpec);
const hasMixedDecision = governancePlan.decisions.some((decision) => {
  const viable = decision.candidates.some((candidate) => !candidate.constraintEvaluations.some((evaluation) => evaluation.hardViolation));
  const invalid = decision.candidates.some((candidate) => candidate.constraintEvaluations.some((evaluation) => evaluation.hardViolation));
  return viable && invalid;
});
assert(hasMixedDecision, `Governance fixture did not produce both viable and hard-invalid candidates: ${JSON.stringify(governancePlan.decisions.map((decision) => decision.candidates.map((candidate) => ({ transformation: candidate.transformation, headroom: candidate.metrics.headroom, motif: candidate.proposedState.structural.motifIdentity, hard: candidate.constraintEvaluations.filter((evaluation) => evaluation.hardViolation).map((evaluation) => evaluation.constraintId) }))))}`);

const legacyPatch = {
  version: '1.0',
  id: 'legacy-test',
  name: 'Legacy test',
  createdAt: '2026-01-01T00:00:00.000Z',
  modifiedAt: '2026-01-01T00:00:00.000Z',
  transport: { bpm: 96, loopBeats: 32 },
  nodes: {},
  edges: [],
  dock: { panels: [] },
  theme: {},
  palettes: {},
};
const migrated = normalizePatch(legacyPatch);
assert(migrated.version === '1.1', 'Legacy patch did not migrate to patch schema 1.1.');
assert(migrated.transport.timeSignature[0] === 4 && Array.isArray(migrated.transport.segments), 'Legacy patch migration did not add transport defaults.');

const persistedPlan = generateComposition(COMPOSITION_EXAMPLES[0]!);
const compositionPatch = normalizePatch({
  ...legacyPatch,
  version: '1.1',
  id: 'composition-persistence-test',
  composition: {
    schemaVersion: 'm8str0.composition.v1',
    spec: persistedPlan.spec,
    plan: persistedPlan,
    overrides: persistedPlan.overrides,
  },
});
assert(compositionPatch.composition?.plan.id === persistedPlan.id, 'Patch 1.1 composition attachment did not reload intact.');
assert(compositionPatch.composition?.plan.schemaVersion === 'm8str0.plan.v2', 'Patch 1.1 lost the current plan schema.');

console.log(`Composer verification passed for ${COMPOSITION_EXAMPLES.length} examples plus governance and persistence fixtures.`);
