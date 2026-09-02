import type { CSSProperties } from 'react';
import { decisionAtBeat } from '../../composition/composer';
import type {
  CandidateTransition,
  CompositionPlan,
  MusicalPresentationState,
} from '../../types/composition';

interface CanonTransverseViewProps {
  plan: CompositionPlan;
  beat: number;
  state: MusicalPresentationState;
}

const AXES = ['Coherence', 'Futures', 'Headroom', 'Identity', 'Energy', 'Spectrum'] as const;
const AXIS_HELP: Record<(typeof AXES)[number], string> = {
  Coherence: 'Context-weighted agreement among musical planes.',
  Futures: 'Diversity of sampled next states remaining inside K.',
  Headroom: 'Remaining energetic and spectral margin.',
  Identity: 'Recoverability of the active motif lineage.',
  Energy: 'Current energetic intensity.',
  Spectrum: 'Current spectral width.',
};

export function CanonTransverseView({ plan, beat, state }: CanonTransverseViewProps) {
  const decision = decisionAtBeat(plan, beat);
  const candidates = decision?.candidates ?? [];
  const coherenceBreakdown = [
    ['phase alignment', state.metrics.coherenceComponents.phase],
    ['tonal coherence', state.metrics.coherenceComponents.tonal],
    ['motif continuity', state.metrics.coherenceComponents.motif],
    ['energy-density fit', state.metrics.coherenceComponents.energyDensity],
    ['spectral alignment', state.metrics.coherenceComponents.spectral],
    ['structural fit', state.metrics.coherenceComponents.structural],
  ] as const;

  return (
    <section className="composer-card transverse-card" aria-label="CANON transverse state view">
      <header className="composer-card-header">
        <div>
          <span className="eyebrow">TRANSVERSE · PRESENTATION SLICE x̂(t)</span>
          <h2>{state.sectionLabel} · bar {state.bar + 1} · {state.chord}</h2>
        </div>
        <span className="status-chip subtle">same object · slice at {beat.toFixed(2)} beats</span>
      </header>

      <div className="transverse-content">
        <div className="transverse-projections">
          <figure className="transverse-panel musical-body-panel">
            <figcaption><b>MUSICAL BODY</b><span>state cross-section</span></figcaption>
            <Radar state={state} candidates={candidates} />
          </figure>

          <figure className="transverse-panel phase-orbit-panel">
            <figcaption>
              <b>PHASE ORBITS</b>
              <span>C<sub>phase</sub> {percent(state.metrics.coherenceComponents.phase)}</span>
            </figcaption>
            <PhaseOrbits plan={plan} state={state} />
          </figure>
        </div>

        <div className="transverse-metrics" aria-label="Current CANON metrics">
          <MetricReadout label="Cₓ" name="cross-plane coherence" value={state.metrics.coherence} tone="mint" help="Context-weighted agreement among tonal, temporal, energetic, spectral, and structural planes." />
          <MetricReadout label="Aₛ" name="accessible musical futures" value={state.metrics.accessibleFutures} tone="violet" help="Estimated diversity of sampled next states that remain inside hard K boundaries." />
          <MetricReadout label="Ωᵥ" name="constraint headroom" value={state.metrics.headroom} tone="blue" help="Remaining compositional margin before energetic and spectral load saturate." />
          <MetricReadout label="Π" name="corrective pressure" value={state.metrics.pressure} tone="orange" help="Correction burden required to remain within the active constraint set." />
          <MetricReadout label="Γ" name="goal-relative mismatch" value={state.metrics.mismatchGradient} tone="red" help="Mismatch among musical planes relative to the current trajectory role—not a universal penalty." />
        </div>

        <details className="cx-breakdown transverse-explanation">
          <summary>WHY Cₓ = {percent(state.metrics.coherence)}?</summary>
          <div className="cx-component-grid">
            {coherenceBreakdown.map(([label, value]) => (
              <div key={label}><span>{label}</span><i><b style={{ width: `${value * 100}%` }} /></i><strong>{percent(value)}</strong></div>
            ))}
          </div>
          <div className="state-facts">
            <div><span>Tension</span><strong>{percent(state.tension)}</strong></div>
            <div><span>Density</span><strong>{percent(state.density)}</strong></div>
            <div><span>Motif identity</span><strong>{percent(state.motifSimilarity)}</strong></div>
            <div><span>Form position</span><strong>{percent(state.phase.form)}</strong></div>
          </div>
        </details>
      </div>
    </section>
  );
}

function Radar({
  state,
  candidates,
}: {
  state: MusicalPresentationState;
  candidates: CandidateTransition[];
}) {
  const values = [
    state.metrics.coherence,
    state.metrics.accessibleFutures,
    state.metrics.headroom,
    state.motifSimilarity,
    state.energy,
    state.spectralWidth,
  ];
  return (
    <svg className="canon-radar" viewBox="0 0 420 340" role="img" aria-label="Six-axis musical state cross-section">
      <defs>
        <radialGradient id="canonRadarFill">
          <stop offset="0" stopColor="var(--composer-mint)" stopOpacity="0.38" />
          <stop offset="1" stopColor="var(--composer-violet)" stopOpacity="0.13" />
        </radialGradient>
        <filter id="softGlow">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      {[0.25, 0.5, 0.75, 1].map((level) => (
        <path key={level} d={radarPath(Array(AXES.length).fill(level), 210, 172, 112)} className="radar-grid" />
      ))}
      {AXES.map((axis, index) => {
        const point = polarPoint(index, AXES.length, 1, 210, 172, 112);
        const label = polarPoint(index, AXES.length, 1.25, 210, 172, 112);
        return (
          <g key={axis}>
            <title>{axis}: {AXIS_HELP[axis]}</title>
            <line x1="210" y1="172" x2={point.x} y2={point.y} className="radar-axis" />
            <text x={label.x} y={label.y} textAnchor="middle" className="radar-label">{axis}</text>
          </g>
        );
      })}
      {candidates.map((candidate) => (
        <path
          key={candidate.id}
          d={radarPath(candidateRadarValues(candidate), 210, 172, 112)}
          className={candidate.selected ? 'candidate-radar selected' : 'candidate-radar'}
        />
      ))}
      <path d={radarPath(values, 210, 172, 112)} className="state-radar" fill="url(#canonRadarFill)" filter="url(#softGlow)" />
      {values.map((value, index) => {
        const point = polarPoint(index, AXES.length, value, 210, 172, 112);
        return <circle key={AXES[index]} cx={point.x} cy={point.y} r="4.5" className="state-radar-point" />;
      })}
    </svg>
  );
}

function PhaseOrbits({ plan, state }: { plan: CompositionPlan; state: MusicalPresentationState }) {
  const section = plan.sections.find((item) => item.id === state.sectionId) ?? plan.sections[0]!;
  const phrase = plan.phrases[state.planes.temporal.phraseIndex] ?? plan.phrases[0]!;
  const scales = [
    { key: 'beat', radius: 25, value: state.phase.beat, rate: state.cadence.beat, color: 'var(--composer-red)', ticks: fractions(4) },
    { key: 'bar', radius: 47, value: state.phase.bar, rate: state.cadence.bar, color: 'var(--composer-blue)', ticks: fractions(plan.spec.beatsPerBar) },
    { key: 'phrase', radius: 69, value: state.phase.phrase, rate: state.cadence.phrase, color: 'var(--composer-orange)', ticks: fractions(Math.max(1, phrase.barCount)) },
    {
      key: 'section', radius: 91, value: state.phase.section, rate: state.cadence.section, color: 'var(--composer-mint)',
      ticks: plan.phrases
        .filter((item) => item.startBeat >= section.startBeat && item.startBeat < section.startBeat + section.lengthBeats)
        .map((item) => (item.startBeat - section.startBeat) / section.lengthBeats),
    },
    { key: 'form', radius: 113, value: state.phase.form, rate: state.cadence.form, color: 'var(--composer-violet)', ticks: plan.sections.map((item) => item.startBeat / plan.durationBeats) },
  ] as const;
  const markers = [...scales].reverse().map((scale) => orbitPoint(scale.value, scale.radius));

  return (
    <div className="phase-orbit-wrap">
      <svg className="phase-orbits" viewBox="0 0 360 320" role="img" aria-label="Nested phase orbits with moving markers and hierarchy boundaries">
        <defs>
          <filter id="phaseMarkerGlow"><feGaussianBlur stdDeviation="2.4" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        <g transform="translate(180 154)">
          {scales.map((scale) => (
            <g key={scale.key}>
              <circle r={scale.radius} className="phase-orbit-ring" />
              {scale.ticks.map((tick, index) => <OrbitTick key={`${scale.key}-${index}`} radius={scale.radius} phase={tick} />)}
            </g>
          ))}
          <polyline className="phase-alignment-line" points={markers.map((point) => `${point.x},${point.y}`).join(' ')} />
          {scales.map((scale) => {
            const marker = orbitPoint(scale.value, scale.radius);
            return (
              <g key={`${scale.key}-marker`}>
                <title>{scale.key} θ {percent(scale.value)} · ω {formatRate(scale.rate)}/s</title>
                <circle cx={marker.x} cy={marker.y} r="5" fill={scale.color} className="phase-marker" />
              </g>
            );
          })}
          <circle r="4" className="phase-origin" />
          <text x="0" y="-4" className="phase-center-label">C<tspan baselineShift="sub">phase</tspan></text>
          <text x="0" y="11" className="phase-center-value">{percent(state.metrics.coherenceComponents.phase)}</text>
        </g>
      </svg>
      <div className="phase-scale-list">
        {scales.map((scale) => (
          <span key={scale.key} style={{ '--phase-color': scale.color } as CSSProperties}>
            <i /> <b>{scale.key}</b> θ {percent(scale.value)} <em>ω {formatRate(scale.rate)}/s</em>
          </span>
        ))}
      </div>
    </div>
  );
}

function OrbitTick({ radius, phase }: { radius: number; phase: number }) {
  const inner = orbitPoint(phase, radius - 3.5);
  const outer = orbitPoint(phase, radius + 3.5);
  return <line x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} className="phase-boundary-tick" />;
}

function MetricReadout({
  label, name, value, tone, help,
}: { label: string; name: string; value: number; tone: string; help: string }) {
  return (
    <div className={`metric-readout tone-${tone}`} title={help}>
      <div className="metric-readout-copy">
        <strong>{label}</strong>
        <span>{name}</span>
        <b>{percent(value)}</b>
      </div>
      <div className="metric-track"><i style={{ width: `${value * 100}%` }} /></div>
    </div>
  );
}

function candidateRadarValues(candidate: CandidateTransition): number[] {
  return [
    candidate.metrics.coherence,
    candidate.metrics.accessibleFutures,
    candidate.metrics.headroom,
    candidate.proposedState.structural.motifIdentity,
    candidate.proposedState.energetic.energy,
    candidate.proposedState.spectral.spectralWidth,
  ];
}

function radarPath(values: number[], cx: number, cy: number, radius: number): string {
  return values.map((value, index) => {
    const point = polarPoint(index, values.length, value, cx, cy, radius);
    return `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
  }).join(' ') + ' Z';
}

function polarPoint(index: number, count: number, value: number, cx: number, cy: number, radius: number) {
  const angle = -Math.PI / 2 + index / count * Math.PI * 2;
  return { x: cx + Math.cos(angle) * radius * value, y: cy + Math.sin(angle) * radius * value };
}

function orbitPoint(phase: number, radius: number) {
  const angle = -Math.PI / 2 + phase * Math.PI * 2;
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
}

function fractions(count: number): number[] {
  return Array.from({ length: Math.max(1, count) }, (_, index) => index / Math.max(1, count));
}

function formatRate(value: number): string {
  return value.toFixed(value < 0.1 ? 3 : value < 1 ? 2 : 1);
}

function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}
