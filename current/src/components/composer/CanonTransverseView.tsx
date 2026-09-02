import { decisionAtBeat } from '../../composition/composer';
import { orchestrationCongestion, voiceProjectionAtBeat } from '../../composition/visualProjections';
import type {
  CandidateTransition,
  CompositionPlan,
  MusicalPresentationState,
} from '../../types/composition';
import { PhaseLanes } from './PhaseLanes';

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

          <figure className="transverse-panel phase-lane-panel">
            <figcaption>
              <b>MULTISCALE PHASE</b>
              <span>C<sub>phase</sub> {percent(state.metrics.coherenceComponents.phase)}</span>
            </figcaption>
            <PhaseLanes plan={plan} beat={beat} state={state} />
          </figure>

          <figure className="transverse-panel voice-cross-section-panel">
            <VoiceCrossSection plan={plan} beat={beat} />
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

function VoiceCrossSection({ plan, beat }: { plan: CompositionPlan; beat: number }) {
  const voices = voiceProjectionAtBeat(plan, beat);
  const congestion = orchestrationCongestion(voices);
  return (
    <>
      <figcaption>
        <b>VOICE CROSS-SECTION · ORCHESTRATION</b>
        <span>{voices.filter((voice) => voice.active).length}/4 active · overlap proxy {percent(congestion)}</span>
      </figcaption>
      <div className="voice-cross-section-wrap">
        <svg className="voice-cross-section" viewBox="0 0 760 230" role="img" aria-label="Instrument bodies at the current transverse slice">
          <defs>
            <filter id="voiceBodyGlow"><feGaussianBlur stdDeviation="4" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          </defs>
          {[36, 48, 60, 72, 84, 96].map((midi) => {
            const y = registerY(midi);
            return <g key={midi}><line x1="88" y1={y} x2="706" y2={y} className="voice-register-line" /><text x="72" y={y + 3}>{midi}</text></g>;
          })}
          <line x1="397" y1="20" x2="397" y2="205" className="voice-spectrum-midline" />
          <text x="90" y="219">DARK / NARROW</text><text x="706" y="219" textAnchor="end">BRIGHT / WIDE</text>
          <text x="14" y="20" className="voice-axis-title">REGISTER</text>
          {voices.map((voice) => {
            const x = 150 + voice.brightness * 490;
            const y = registerY(voice.register);
            const rx = 12 + voice.brightness * 35 + voice.continuity * 14;
            const ry = 5 + voice.occupancy * 18;
            return (
              <g key={voice.voice} className={`voice-body voice-${voice.voice}${voice.active ? ' active' : ' inactive'}`}>
                <title>{voice.voice}: register {voice.register.toFixed(1)}, occupancy {percent(voice.occupancy)}, velocity {percent(voice.velocity)}, onset activity {percent(voice.onsetActivity)}</title>
                {voice.active && <ellipse cx={x} cy={y} rx={rx + 9} ry={ry + 7} className="voice-body-halo" />}
                <ellipse cx={x} cy={y} rx={rx} ry={ry} className="voice-body-shape" opacity={voice.active ? 0.22 + voice.velocity * 0.72 : 0.12} filter={voice.active ? 'url(#voiceBodyGlow)' : undefined} />
                {voice.onsetActivity > 0.05 && <path d={`M ${x - rx} ${y} L ${x - rx - 9 * voice.onsetActivity} ${y - 7} M ${x + rx} ${y} L ${x + rx + 9 * voice.onsetActivity} ${y + 7}`} className="voice-onset-mark" />}
                <text x={x} y={y + 3} textAnchor="middle" className="voice-body-label">{voice.voice.toUpperCase()}</text>
              </g>
            );
          })}
        </svg>
        <div className="voice-projection-legend">
          <span><b>position</b> register + brightness</span>
          <span><b>body</b> occupancy + continuity</span>
          <span><b>intensity</b> velocity</span>
          <span><b>edge marks</b> onset activity</span>
        </div>
      </div>
    </>
  );
}

function registerY(register: number): number {
  return 201 - Math.max(0, Math.min(1, (register - 34) / 64)) * 172;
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
