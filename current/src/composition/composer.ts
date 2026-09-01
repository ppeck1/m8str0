import type {
  CandidateTransition,
  CanonDecision,
  CanonMetrics,
  CompositionPlan,
  CompositionSection,
  CompositionSpec,
  MusicalMode,
  MusicalStateSnapshot,
  ScoreEvent,
  TransformationKind,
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

const SECTION_COLORS = ['#53d8c8', '#7c5cbf', '#f0a35b', '#ef6f8e', '#72a9ff', '#c9df72'];

const PROGRESSIONS: Record<CompositionSpec['style'], number[][]> = {
  cinematic: [[0, 5, 2, 6], [0, 3, 5, 4], [5, 3, 0, 4], [3, 4, 5, 4]],
  pulse:     [[0, 5, 2, 6], [0, 6, 5, 6], [3, 0, 5, 6], [5, 6, 0, 4]],
  ambient:   [[0, 3, 4, 3], [0, 2, 5, 3], [3, 0, 4, 5], [0, 4, 3, 0]],
  nocturne:  [[0, 5, 3, 4], [0, 2, 5, 4], [3, 0, 6, 4], [5, 3, 4, 0]],
};

const TRANSFORM_LABELS: Record<TransformationKind, { label: string; description: string }> = {
  recall: {
    label: 'Recover identity',
    description: 'Return close to the original motif and harmonic region.',
  },
  develop: {
    label: 'Develop the idea',
    description: 'Rotate and reshape the motif while preserving its interval vocabulary.',
  },
  contrast: {
    label: 'Open a contrast',
    description: 'Invert the contour and move into a less familiar harmonic region.',
  },
};

export function generateComposition(
  rawSpec: CompositionSpec,
  overrides: Record<string, TransformationKind> = {},
): CompositionPlan {
  const spec = normalizeSpec(rawSpec);
  const random = seededRandom(spec.seed);
  const sectionBarCounts = distributeBars(spec.bars, spec.form.length);
  const sections: CompositionSection[] = [];
  const decisions: CanonDecision[] = [];
  let startBeat = 0;

  for (let sectionIndex = 0; sectionIndex < spec.form.length; sectionIndex++) {
    const label = spec.form[sectionIndex] ?? `S${sectionIndex + 1}`;
    const sectionBars = sectionBarCounts[sectionIndex] ?? 1;
    let transformation: TransformationKind = 'recall';

    if (sectionIndex > 0) {
      const decision = buildDecision(spec, sectionIndex, startBeat, random, overrides);
      decisions.push(decision);
      transformation = decision.candidates.find((candidate) => candidate.selected)?.transformation ?? 'develop';
    }

    sections.push({
      id: `section-${sectionIndex}`,
      label,
      startBeat,
      lengthBeats: sectionBars * spec.beatsPerBar,
      transformation,
      progression: progressionFor(spec, sectionIndex, transformation),
      color: SECTION_COLORS[sectionIndex % SECTION_COLORS.length] ?? '#7c5cbf',
    });
    startBeat += sectionBars * spec.beatsPerBar;
  }

  const events: ScoreEvent[] = [];
  const states: MusicalStateSnapshot[] = [];
  for (let sectionIndex = 0; sectionIndex < sections.length; sectionIndex++) {
    const section = sections[sectionIndex]!;
    const sectionBars = Math.round(section.lengthBeats / spec.beatsPerBar);
    const transformedMotif = transformMotif(spec.motif, section.transformation, sectionIndex);
    const decisionMetrics = sectionIndex === 0
      ? initialMetrics(spec.energyArc[0] ?? 0.25)
      : selectedMetrics(decisions[sectionIndex - 1]!);

    for (let localBar = 0; localBar < sectionBars; localBar++) {
      const globalBar = Math.round(section.startBeat / spec.beatsPerBar) + localBar;
      const beat = globalBar * spec.beatsPerBar;
      const chordDegree = section.progression[localBar % section.progression.length] ?? 0;
      const progress = sectionBars <= 1 ? 1 : localBar / (sectionBars - 1);
      const energyTarget = clamp01(spec.energyArc[sectionIndex] ?? 0.5);
      const priorEnergy = clamp01(spec.energyArc[Math.max(0, sectionIndex - 1)] ?? energyTarget);
      const energy = lerp(priorEnergy, energyTarget, sectionIndex === 0 ? (localBar + 1) / sectionBars : progress);
      const density = clamp01(0.2 + energy * 0.65 + jitter(random, 0.045));
      const spectralWidth = clamp01(0.22 + energy * 0.7 + (section.transformation === 'contrast' ? 0.06 : 0));
      const tension = chordTension(chordDegree, sectionIndex, sections.length);
      const motifSimilarity = motifSimilarityFor(section.transformation, progress);
      const metrics = metricsForState(decisionMetrics, energy, density, spectralWidth, motifSimilarity, tension);

      states.push({
        beat,
        bar: globalBar,
        sectionId: section.id,
        sectionLabel: section.label,
        chord: chordName(spec.tonic, spec.mode, chordDegree),
        energy,
        density,
        spectralWidth,
        tension,
        motifSimilarity,
        metrics,
        phase: {
          beat: 0,
          bar: (globalBar % 4) / 4,
          phrase: localBar / Math.max(sectionBars, 1),
          section: localBar / Math.max(sectionBars, 1),
          form: globalBar / Math.max(spec.bars, 1),
        },
      });

      events.push(...eventsForBar({
        spec,
        section,
        transformedMotif,
        chordDegree,
        beat,
        globalBar,
        energy,
        density,
        spectralWidth,
        random,
      }));
    }
  }

  const durationBeats = spec.bars * spec.beatsPerBar;
  for (const event of events) {
    event.durationBeats = Math.max(0.01, Math.min(event.durationBeats, durationBeats - event.startBeat));
  }
  events.sort((a, b) => a.startBeat - b.startBeat || a.voice.localeCompare(b.voice));

  return {
    schemaVersion: 'm8str0.plan.v1',
    id: `plan-${hashString(`${spec.id}:${spec.seed}:${JSON.stringify(overrides)}`).toString(16)}`,
    generatedAt: new Date().toISOString(),
    spec,
    durationBeats,
    sections,
    events,
    states,
    decisions,
    overrides: { ...overrides },
  };
}

export function stateAtBeat(plan: CompositionPlan, beat: number): MusicalStateSnapshot {
  let selected = plan.states[0]!;
  for (const state of plan.states) {
    if (state.beat > beat) break;
    selected = state;
  }
  return selected;
}

export function decisionAtBeat(plan: CompositionPlan, beat: number): CanonDecision | null {
  let selected: CanonDecision | null = null;
  for (const decision of plan.decisions) {
    if (decision.atBeat > beat) break;
    selected = decision;
  }
  return selected ?? plan.decisions[0] ?? null;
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

function buildDecision(
  spec: CompositionSpec,
  sectionIndex: number,
  atBeat: number,
  random: () => number,
  overrides: Record<string, TransformationKind>,
): CanonDecision {
  const id = `transition-${sectionIndex}`;
  const label = spec.form[sectionIndex] ?? `S${sectionIndex + 1}`;
  const goalKind = trajectoryGoal(label, sectionIndex, spec.form.length);
  const candidates: CandidateTransition[] = (['recall', 'develop', 'contrast'] as TransformationKind[]).map((transformation) => {
    const energy = spec.energyArc[sectionIndex] ?? 0.5;
    const base = candidateMetrics(transformation, energy, sectionIndex / Math.max(spec.form.length - 1, 1), random);
    const noveltyTarget = goalKind === 'intensify' ? 0.78 : goalKind === 'resolve' ? 0.28 : 0.55;
    const targetFit = 1 - Math.abs(base.novelty - noveltyTarget);
    const score = clamp01(
      base.coherence * 0.27 + base.accessibleFutures * 0.21 + base.headroom * 0.16 +
      (1 - base.pressure) * 0.12 + targetFit * 0.24,
    );
    const corrections: string[] = [];
    const violations: string[] = [];
    if (base.headroom < 0.28) corrections.push('Thin one layer to restore spectral headroom.');
    if (base.coherence < 0.62) corrections.push('Retain the motif rhythm beneath the contrasting contour.');
    if (base.pressure > 0.78) violations.push('Combined density and spectral load exceed the preferred margin.');
    const copy = TRANSFORM_LABELS[transformation];
    return {
      id: `${id}-${transformation}`,
      transformation,
      label: copy.label,
      description: copy.description,
      score,
      metrics: base,
      corrections,
      violations,
      selected: false,
    } satisfies CandidateTransition;
  });

  const override = overrides[id];
  const viable = candidates.filter((candidate) => candidate.violations.length === 0);
  const selected = (override ? candidates.find((candidate) => candidate.transformation === override) : undefined)
    ?? [...(viable.length > 0 ? viable : candidates)].sort((a, b) => b.score - a.score)[0]!;
  for (const candidate of candidates) candidate.selected = candidate.id === selected.id;

  return {
    id,
    sectionIndex,
    sectionLabel: label,
    atBeat,
    trajectoryGoal: goalKind === 'intensify'
      ? 'Increase contrast and energy while preserving a recoverable motif path.'
      : goalKind === 'resolve'
        ? 'Reduce pressure and make the established identity plainly recoverable.'
        : 'Develop the material without exhausting useful future transitions.',
    selectedCandidateId: selected.id,
    candidates,
  };
}

function candidateMetrics(
  transformation: TransformationKind,
  energy: number,
  formProgress: number,
  random: () => number,
): CanonMetrics {
  const profile = transformation === 'recall'
    ? { coherence: 0.92, futures: 0.62, novelty: 0.24, load: 0.02 }
    : transformation === 'develop'
      ? { coherence: 0.82, futures: 0.84, novelty: 0.58, load: 0.08 }
      : { coherence: 0.66, futures: 0.7, novelty: 0.86, load: 0.16 };
  const pressure = clamp01(energy * 0.56 + profile.load + formProgress * 0.12 + jitter(random, 0.035));
  return {
    coherence: clamp01(profile.coherence + jitter(random, 0.025)),
    accessibleFutures: clamp01(profile.futures - formProgress * 0.12 + jitter(random, 0.03)),
    headroom: clamp01(1 - energy * 0.62 - profile.load + jitter(random, 0.025)),
    pressure,
    novelty: clamp01(profile.novelty + jitter(random, 0.025)),
  };
}

function metricsForState(
  base: CanonMetrics,
  energy: number,
  density: number,
  spectralWidth: number,
  motifSimilarity: number,
  tension: number,
): CanonMetrics {
  const load = energy * 0.42 + density * 0.3 + spectralWidth * 0.28;
  return {
    coherence: clamp01(base.coherence * 0.62 + motifSimilarity * 0.25 + (1 - Math.abs(energy - density)) * 0.13),
    accessibleFutures: clamp01(base.accessibleFutures * 0.76 + (1 - Math.abs(tension - 0.55)) * 0.24),
    headroom: clamp01(1 - load * 0.82),
    pressure: clamp01(base.pressure * 0.48 + load * 0.34 + tension * 0.18),
    novelty: base.novelty,
  };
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
  random: () => number;
}): ScoreEvent[] {
  const { spec, section, transformedMotif, chordDegree, beat, globalBar, energy, density, spectralWidth, random } = args;
  const events: ScoreEvent[] = [];
  const chord = chordMidi(spec.tonic, spec.mode, chordDegree, 4);
  const root = chordMidi(spec.tonic, spec.mode, chordDegree, 2)[0]!;

  events.push({
    id: `pad-${globalBar}`,
    voice: 'pad', sectionId: section.id, startBeat: beat, durationBeats: spec.beatsPerBar * 0.96,
    midiNotes: chord, velocity: clamp01(0.2 + energy * 0.45), brightness: spectralWidth,
  });

  const bassPulses = density > 0.62 ? 2 : 1;
  for (let pulse = 0; pulse < bassPulses; pulse++) {
    events.push({
      id: `bass-${globalBar}-${pulse}`,
      voice: 'bass', sectionId: section.id,
      startBeat: beat + pulse * (spec.beatsPerBar / bassPulses),
      durationBeats: spec.beatsPerBar / bassPulses * 0.82,
      midiNotes: [root], velocity: clamp01(0.34 + energy * 0.42), brightness: 0.22 + spectralWidth * 0.25,
    });
  }

  const steps = transformedMotif.length;
  const stepBeats = spec.beatsPerBar / Math.max(steps, 1);
  for (let step = 0; step < steps; step++) {
    const restChance = clamp01(0.38 - density * 0.3);
    if (random() < restChance && step !== 0) continue;
    const degree = transformedMotif[(step + globalBar) % steps] ?? 0;
    const note = degreeMidi(spec.tonic, spec.mode, degree, 5) + (section.transformation === 'contrast' && step % 3 === 0 ? 12 : 0);
    events.push({
      id: `melody-${globalBar}-${step}`,
      voice: 'melody', sectionId: section.id, startBeat: beat + step * stepBeats,
      durationBeats: stepBeats * (spec.style === 'ambient' ? 1.4 : 0.74),
      midiNotes: [Math.min(96, note)], velocity: clamp01(0.34 + energy * 0.52 + jitter(random, 0.06)),
      brightness: clamp01(0.38 + spectralWidth * 0.54),
    });
  }

  const pulseCount = spec.style === 'ambient' ? (energy > 0.48 ? 2 : 0) : Math.max(1, Math.round(spec.beatsPerBar * density));
  for (let pulse = 0; pulse < pulseCount; pulse++) {
    events.push({
      id: `pulse-${globalBar}-${pulse}`,
      voice: 'pulse', sectionId: section.id,
      startBeat: beat + pulse * (spec.beatsPerBar / pulseCount), durationBeats: 0.09,
      midiNotes: [84 + (pulse % 2) * 3], velocity: clamp01(0.16 + energy * 0.34), brightness: 0.8,
    });
  }

  return events;
}

function progressionFor(spec: CompositionSpec, sectionIndex: number, transformation: TransformationKind): number[] {
  const bank = PROGRESSIONS[spec.style];
  const source = [...(bank[sectionIndex % bank.length] ?? bank[0]!)];
  if (transformation === 'develop') return [...source.slice(1), source[0]!];
  if (transformation === 'contrast') return source.map((degree, index) => mod(6 - degree + (index % 2), 7));
  return source;
}

function transformMotif(motif: number[], transformation: TransformationKind, sectionIndex: number): number[] {
  if (transformation === 'recall') return motif.map((degree, index) => mod(degree + (sectionIndex > 0 && index % 4 === 3 ? 1 : 0), 7));
  if (transformation === 'develop') {
    const rotate = sectionIndex % motif.length;
    const shifted = [...motif.slice(rotate), ...motif.slice(0, rotate)];
    return shifted.map((degree, index) => mod(degree + (index % 3 === 0 ? 1 : 0), 7));
  }
  const anchor = motif[0] ?? 0;
  return [...motif].reverse().map((degree) => mod(anchor - (degree - anchor), 7));
}

function selectedMetrics(decision: CanonDecision): CanonMetrics {
  return decision.candidates.find((candidate) => candidate.id === decision.selectedCandidateId)?.metrics
    ?? decision.candidates[0]!.metrics;
}

function initialMetrics(energy: number): CanonMetrics {
  return { coherence: 0.9, accessibleFutures: 0.9, headroom: clamp01(1 - energy * 0.55), pressure: energy * 0.35, novelty: 0.18 };
}

function trajectoryGoal(label: string, index: number, length: number): 'intensify' | 'resolve' | 'develop' {
  const upper = label.toUpperCase();
  if (upper.includes('BUILD') || upper.includes('CLIMAX') || upper === 'B') return 'intensify';
  if (upper.includes('RETURN') || upper.includes('CODA') || index === length - 1 || upper.includes('″')) return 'resolve';
  return 'develop';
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

function motifSimilarityFor(transformation: TransformationKind, progress: number): number {
  if (transformation === 'recall') return clamp01(0.94 - progress * 0.05);
  if (transformation === 'develop') return clamp01(0.76 - progress * 0.08);
  return clamp01(0.55 + progress * 0.08);
}

function distributeBars(bars: number, sectionCount: number): number[] {
  const base = Math.floor(bars / sectionCount);
  let remainder = bars % sectionCount;
  return Array.from({ length: sectionCount }, () => base + (remainder-- > 0 ? 1 : 0));
}

function seededRandom(seed: string): () => number {
  let state = hashString(seed) || 0x9e3779b9;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = value + Math.imul(value ^ (value >>> 7), 61 | value) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function jitter(random: () => number, amount: number): number {
  return (random() * 2 - 1) * amount;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function mod(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}
