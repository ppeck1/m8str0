import { decisionAtBeat, stateAtBeat } from '../../composition/composer';
import type { CandidateTransition, CompositionPlan } from '../../types/composition';

interface CanonTransverseViewProps {
  plan: CompositionPlan;
  beat: number;
}

const AXES = ['Coherence', 'Futures', 'Headroom', 'Identity', 'Energy', 'Spectrum'] as const;

export function CanonTransverseView({ plan, beat }: CanonTransverseViewProps) {
  const state = stateAtBeat(plan, beat);
  const decision = decisionAtBeat(plan, beat);
  const values = [
    state.metrics.coherence,
    state.metrics.accessibleFutures,
    state.metrics.headroom,
    state.motifSimilarity,
    state.energy,
    state.spectralWidth,
  ];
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
          <span className="eyebrow">TRANSVERSE VIEW · CURRENT CROSS-SECTION</span>
          <h2>{state.sectionLabel} · bar {state.bar + 1}</h2>
        </div>
        <span className="status-chip">{state.chord}</span>
      </header>

      <div className="transverse-layout">
        <svg className="canon-radar" viewBox="0 0 560 430" role="img" aria-label="Six-axis musical and CANON state cross-section">
          <defs>
            <radialGradient id="canonRadarFill">
              <stop offset="0" stopColor="var(--composer-mint)" stopOpacity="0.34" />
              <stop offset="1" stopColor="var(--composer-violet)" stopOpacity="0.14" />
            </radialGradient>
            <filter id="softGlow">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>

          {[0.25, 0.5, 0.75, 1].map((level) => (
            <path key={level} d={radarPath(Array(AXES.length).fill(level), 238, 210, 142)} className="radar-grid" />
          ))}
          {AXES.map((axis, index) => {
            const point = polarPoint(index, AXES.length, 1, 238, 210, 142);
            const label = polarPoint(index, AXES.length, 1.18, 238, 210, 142);
            return (
              <g key={axis}>
                <line x1="238" y1="210" x2={point.x} y2={point.y} className="radar-axis" />
                <text x={label.x} y={label.y} textAnchor="middle" className="radar-label">{axis}</text>
              </g>
            );
          })}

          {candidates.map((candidate) => (
            <path
              key={candidate.id}
              d={radarPath(candidateRadarValues(candidate), 238, 210, 142)}
              className={candidate.selected ? 'candidate-radar selected' : 'candidate-radar'}
            />
          ))}
          <path d={radarPath(values, 238, 210, 142)} className="state-radar" fill="url(#canonRadarFill)" filter="url(#softGlow)" />
          {values.map((value, index) => {
            const point = polarPoint(index, AXES.length, value, 238, 210, 142);
            return <circle key={AXES[index]} cx={point.x} cy={point.y} r="4" className="state-radar-point" />;
          })}

          <g transform="translate(462 89)">
            <text className="phase-title" x="0" y="-68">MULTISCALE PHASE</text>
            <PhaseRing radius={56} value={state.phase.form} label="form" color="var(--composer-violet)" />
            <PhaseRing radius={45} value={state.phase.section} label="section" color="var(--composer-mint)" />
            <PhaseRing radius={34} value={state.phase.phrase} label="phrase" color="var(--composer-orange)" />
            <PhaseRing radius={23} value={state.phase.bar} label="bar" color="var(--composer-blue)" />
            <PhaseRing radius={12} value={state.phase.beat} label="beat" color="var(--composer-red)" />
          </g>

          <text x="462" y="190" textAnchor="middle" className="phase-caption">
            θ · where the cycles are
          </text>
          <text x="462" y="207" textAnchor="middle" className="phase-caption">
            ω · {state.cadence.beat.toFixed(2)} → {state.cadence.form.toFixed(3)} cycles/s
          </text>
          <PhaseLegend state={state} />
        </svg>

        <div className="transverse-readout">
          <MetricReadout label="Cₓ" name="cross-plane coherence" value={state.metrics.coherence} tone="mint" help="Context-weighted agreement among tonal, temporal, energetic, spectral, and structural planes." />
          <MetricReadout label="Aₛ" name="accessible musical futures" value={state.metrics.accessibleFutures} tone="violet" help="Estimated diversity of sampled next states that remain inside hard K boundaries." />
          <MetricReadout label="Ωᵥ" name="constraint headroom" value={state.metrics.headroom} tone="blue" help="Remaining compositional margin before energetic and spectral load saturate." />
          <MetricReadout label="Π" name="corrective pressure" value={state.metrics.pressure} tone="orange" help="Correction burden required to remain within the active constraint set." />
          <MetricReadout label="Γ" name="goal-relative mismatch" value={state.metrics.mismatchGradient} tone="red" help="Mismatch among musical planes relative to the current trajectory role—not a universal penalty." />
          <details className="cx-breakdown">
            <summary>Why Cₓ = {percent(state.metrics.coherence)}</summary>
            {coherenceBreakdown.map(([label, value]) => (
              <div key={label}><span>{label}</span><i><b style={{ width: `${value * 100}%` }} /></i><strong>{percent(value)}</strong></div>
            ))}
          </details>
          <div className="state-facts">
            <div><span>Tension</span><strong>{percent(state.tension)}</strong></div>
            <div><span>Density</span><strong>{percent(state.density)}</strong></div>
            <div><span>Motif identity</span><strong>{percent(state.motifSimilarity)}</strong></div>
            <div><span>Form position</span><strong>{percent(state.phase.form)}</strong></div>
            <div><span>Phrase cadence ω</span><strong>{state.cadence.phrase.toFixed(3)}/s</strong></div>
            <div><span>Section cadence ω</span><strong>{state.cadence.section.toFixed(3)}/s</strong></div>
          </div>
        </div>
      </div>
    </section>
  );
}

function PhaseRing({ radius, value, label, color }: { radius: number; value: number; label: string; color: string }) {
  const circumference = Math.PI * 2 * radius;
  return (
    <g transform="rotate(-90)">
      <title>{label}: {percent(value)}</title>
      <circle r={radius} cx="0" cy="0" className="phase-ring-bg" />
      <circle
        r={radius} cx="0" cy="0" fill="none" stroke={color} strokeWidth="4"
        strokeLinecap="round" strokeDasharray={`${circumference * Math.max(0.015, value)} ${circumference}`}
      />
    </g>
  );
}

function PhaseLegend({ state }: { state: ReturnType<typeof stateAtBeat> }) {
  const rows = [
    ['beat', state.phase.beat, state.cadence.beat, 'var(--composer-red)'],
    ['bar', state.phase.bar, state.cadence.bar, 'var(--composer-blue)'],
    ['phrase', state.phase.phrase, state.cadence.phrase, 'var(--composer-orange)'],
    ['section', state.phase.section, state.cadence.section, 'var(--composer-mint)'],
    ['form', state.phase.form, state.cadence.form, 'var(--composer-violet)'],
  ] as const;
  return (
    <g transform="translate(396 232)" className="phase-legend">
      {rows.map(([label, phase, cadence, color], index) => (
        <g key={label} transform={`translate(0 ${index * 17})`}>
          <circle cx="0" cy="0" r="3" fill={color} />
          <text x="9" y="3">{label}</text>
          <text x="76" y="3" className="phase-legend-value">θ {percent(phase)} · ω {cadence.toFixed(cadence < 0.1 ? 3 : 2)}/s</text>
        </g>
      ))}
    </g>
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
