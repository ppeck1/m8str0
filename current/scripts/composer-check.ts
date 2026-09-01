import { generateComposition } from '../src/composition/composer';
import { COMPOSITION_EXAMPLES } from '../src/composition/examples';
import { buildCompositionMidi } from '../src/composition/compositionExport';
import { normalizePatch } from '../src/persistence/patchSchema';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

for (const example of COMPOSITION_EXAMPLES) {
  const first = generateComposition(example);
  const second = generateComposition(example);
  const stableProjection = (plan: typeof first) => JSON.stringify({
    spec: plan.spec,
    sections: plan.sections,
    events: plan.events,
    states: plan.states,
    decisions: plan.decisions,
  });

  assert(stableProjection(first) === stableProjection(second), `${example.title} is not deterministic.`);
  assert(first.durationBeats === example.bars * example.beatsPerBar, `${example.title} has the wrong duration.`);
  assert(first.sections.length === example.form.length, `${example.title} has the wrong section count.`);
  assert(new Set(first.events.map((event) => event.voice)).size === 4, `${example.title} does not render all four voices.`);
  assert(first.events.every((event) => event.startBeat >= 0 && event.startBeat + event.durationBeats <= first.durationBeats + 0.001), `${example.title} contains an out-of-range event.`);
  assert(first.decisions.every((decision) => decision.candidates.length === 3), `${example.title} does not expose three candidate futures.`);
  assert(first.decisions.every((decision) => decision.candidates.filter((candidate) => candidate.selected).length === 1), `${example.title} has an ambiguous selected future.`);
  assert(first.states.every((state) => Object.values(state.metrics).every((value) => value >= 0 && value <= 1)), `${example.title} produced an unbounded CANON metric.`);
  const midi = buildCompositionMidi(first);
  assert(String.fromCharCode(...midi.slice(0, 4)) === 'MThd', `${example.title} did not produce a valid MIDI header.`);

  const decision = first.decisions[0];
  if (decision) {
    const overridden = generateComposition(example, { [decision.id]: 'contrast' });
    const selected = overridden.decisions[0]?.candidates.find((candidate) => candidate.selected);
    assert(selected?.transformation === 'contrast', `${example.title} did not honor a candidate override.`);
  }
}

const migrated = normalizePatch({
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
});
assert(migrated.version === '1.1', 'Legacy patch did not migrate to patch schema 1.1.');
assert(migrated.transport.timeSignature[0] === 4 && Array.isArray(migrated.transport.segments), 'Legacy patch migration did not add transport defaults.');

console.log(`Composer verification passed for ${COMPOSITION_EXAMPLES.length} examples.`);
