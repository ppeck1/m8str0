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
              <stop offset="0" stopColor="#53d8c8" stopOpacity="0.34" />
              <stop offset="1" stopColor="#7c5cbf" stopOpacity="0.14" />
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
              d={radarPath(candidateRadarValues(candidate, state.energy, state.spectralWidth), 238, 210, 142)}
              className={candidate.selected ? 'candidate-radar selected' : 'candidate-radar'}
            />
          ))}
          <path d={radarPath(values, 238, 210, 142)} className="state-radar" fill="url(#canonRadarFill)" filter="url(#softGlow)" />
          {values.map((value, index) => {
            const point = polarPoint(index, AXES.length, value, 238, 210, 142);
            return <circle key={AXES[index]} cx={point.x} cy={point.y} r="4" className="state-radar-point" />;
          })}

          <g transform="translate(462 87)">
            <text className="phase-title" x="0" y="-25">MULTISCALE PHASE</text>
            <PhaseRing radius={52} value={state.phase.form} label="form" color="#7c5cbf" />
            <PhaseRing radius={40} value={state.phase.section} label="section" color="#53d8c8" />
            <PhaseRing radius={28} value={state.phase.phrase} label="phrase" color="#f0a35b" />
            <PhaseRing radius={16} value={(beat % plan.spec.beatsPerBar) / plan.spec.beatsPerBar} label="beat" color="#ef6f8e" />
          </g>

          <text x="462" y="190" textAnchor="middle" className="phase-caption">
            θ · where the cycles are
          </text>
        </svg>

        <div className="transverse-readout">
          <MetricReadout label="Cₓ" name="cross-plane coherence" value={state.metrics.coherence} tone="mint" />
          <MetricReadout label="Aₛ" name="estimated viable futures" value={state.metrics.accessibleFutures} tone="violet" />
          <MetricReadout label="Ωᵥ" name="constraint headroom" value={state.metrics.headroom} tone="blue" />
          <MetricReadout label="Π" name="corrective pressure" value={state.metrics.pressure} tone="orange" invert />
          <div className="state-facts">
            <div><span>Tension</span><strong>{percent(state.tension)}</strong></div>
            <div><span>Density</span><strong>{percent(state.density)}</strong></div>
            <div><span>Motif identity</span><strong>{percent(state.motifSimilarity)}</strong></div>
            <div><span>Form position</span><strong>{percent(state.phase.form)}</strong></div>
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
      <circle r={radius} cx="0" cy="0" className="phase-ring-bg" />
      <circle
        r={radius} cx="0" cy="0" fill="none" stroke={color} strokeWidth="4"
        strokeLinecap="round" strokeDasharray={`${circumference * Math.max(0.015, value)} ${circumference}`}
      />
      <text transform="rotate(90)" x="0" y={-radius + 4} textAnchor="middle" className="phase-ring-label">{label}</text>
    </g>
  );
}

function MetricReadout({
  label, name, value, tone, invert = false,
}: { label: string; name: string; value: number; tone: string; invert?: boolean }) {
  const health = invert ? 1 - value : value;
  return (
    <div className={`metric-readout tone-${tone}`}>
      <div className="metric-readout-copy">
        <strong>{label}</strong>
        <span>{name}</span>
        <b>{percent(value)}</b>
      </div>
      <div className="metric-track"><i style={{ width: `${health * 100}%` }} /></div>
    </div>
  );
}

function candidateRadarValues(candidate: CandidateTransition, energy: number, spectrum: number): number[] {
  const identity = candidate.transformation === 'recall' ? 0.94 : candidate.transformation === 'develop' ? 0.76 : 0.56;
  return [
    candidate.metrics.coherence,
    candidate.metrics.accessibleFutures,
    candidate.metrics.headroom,
    identity,
    energy,
    spectrum,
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
