import { decisionAtBeat } from '../../composition/composer';
import type {
  CandidateTransition,
  CompositionPlan,
  MusicalPresentationState,
} from '../../types/composition';
import { PhaseLanes } from './PhaseLanes';
import { VoiceOrchestrationView } from './VoiceOrchestrationView';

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
            <MusicalBodyRadar state={state} candidates={candidates} />
          </figure>

          <figure className="transverse-panel phase-lane-panel">
            <figcaption>
              <b>MULTISCALE PHASE</b>
              <span>C<sub>phase</sub> {percent(state.metrics.coherenceComponents.phase)}</span>
            </figcaption>
            <PhaseLanes plan={plan} beat={beat} state={state} />
          </figure>

          <figure className="transverse-panel voice-cross-section-panel">
            <figcaption>
              <b>VOICE CROSS-SECTION · ORCHESTRATION</b>
              <span>actual pitch range × estimated spectral footprint</span>
            </figcaption>
            <VoiceOrchestrationView plan={plan} beat={beat} />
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

export function MusicalBodyRadar({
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

export function MusicalBodyRadarView({ plan, beat, state }: CanonTransverseViewProps) {
  return <MusicalBodyRadar state={state} candidates={decisionAtBeat(plan, beat)?.candidates ?? []} />;
}

export function CanonMetricsView({ state }: { state: MusicalPresentationState }) {
  return (
    <div className="transverse-metrics canvas-metrics" aria-label="Current CANON metrics">
      <MetricReadout label="Cₓ" name="cross-plane coherence" value={state.metrics.coherence} tone="mint" help="Context-weighted agreement among tonal, temporal, energetic, spectral, and structural planes." />
      <MetricReadout label="Aₛ" name="accessible musical futures" value={state.metrics.accessibleFutures} tone="violet" help="Estimated diversity of sampled next states that remain inside hard K boundaries." />
      <MetricReadout label="Ωᵥ" name="constraint headroom" value={state.metrics.headroom} tone="blue" help="Remaining compositional margin before energetic and spectral load saturate." />
      <MetricReadout label="Π" name="corrective pressure" value={state.metrics.pressure} tone="orange" help="Correction burden required to remain within the active constraint set." />
      <MetricReadout label="Γ" name="goal-relative mismatch" value={state.metrics.mismatchGradient} tone="red" help="Mismatch among musical planes relative to the current trajectory role—not a universal penalty." />
    </div>
  );
}

export function CoherenceBreakdownView({ state }: { state: MusicalPresentationState }) {
  const components = [
    ['phase alignment', state.metrics.coherenceComponents.phase],
    ['tonal coherence', state.metrics.coherenceComponents.tonal],
    ['motif continuity', state.metrics.coherenceComponents.motif],
    ['energy-density fit', state.metrics.coherenceComponents.energyDensity],
    ['spectral alignment', state.metrics.coherenceComponents.spectral],
    ['structural fit', state.metrics.coherenceComponents.structural],
  ] as const;
  return (
    <div className="cx-breakdown canvas-coherence">
      <strong className="canvas-coherence-total">Cₓ {percent(state.metrics.coherence)}</strong>
      <div className="cx-component-grid">
        {components.map(([label, value]) => <div key={label}><span>{label}</span><i><b style={{ width: `${value * 100}%` }} /></i><strong>{percent(value)}</strong></div>)}
      </div>
      <div className="state-facts">
        <div><span>Tension</span><strong>{percent(state.tension)}</strong></div>
        <div><span>Density</span><strong>{percent(state.density)}</strong></div>
        <div><span>Motif identity</span><strong>{percent(state.motifSimilarity)}</strong></div>
        <div><span>Form position</span><strong>{percent(state.phase.form)}</strong></div>
      </div>
    </div>
  );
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

function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}
