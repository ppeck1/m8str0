import { useState, type CSSProperties } from 'react';
import { phaseBoundaryData, phaseLaneData, type PhaseScale } from '../../composition/visualProjections';
import type { CompositionPlan, MusicalPresentationState } from '../../types/composition';

interface PhaseLanesProps {
  plan: CompositionPlan;
  beat: number;
  state: MusicalPresentationState;
}

type PhaseMode = 'normalized' | 'alignment';

const SCALE_COLOR: Record<PhaseScale, string> = {
  form: 'var(--composer-violet)',
  section: 'var(--composer-mint)',
  phrase: 'var(--composer-orange)',
  bar: 'var(--composer-blue)',
  beat: 'var(--composer-red)',
};

export function PhaseLanes({ plan, beat, state }: PhaseLanesProps) {
  const [mode, setMode] = useState<PhaseMode>('normalized');
  const lanes = phaseLaneData(state.phase, state.cadence);
  return (
    <div className="phase-lanes-wrap">
      <div className="phase-mode-switcher" aria-label="Phase view">
        <span>PHASE</span>
        <div>
          <button className={mode === 'normalized' ? 'active' : ''} onClick={() => setMode('normalized')}>Normalized</button>
          <button className={mode === 'alignment' ? 'active' : ''} onClick={() => setMode('alignment')}>Alignment</button>
        </div>
      </div>
      {mode === 'normalized'
        ? (
          <div className="normalized-phase" aria-label="Normalized multiscale phase lanes">
            <div className="phase-ruler"><span>0%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span></div>
            {lanes.map((lane) => (
              <div
                key={lane.scale}
                className="phase-lane-row"
                style={{
                  '--phase-color': SCALE_COLOR[lane.scale],
                  '--phase-position': `${lane.phase * 100}%`,
                } as CSSProperties}
                title={`${lane.scale} is ${percent(lane.phase)} through its cycle; period ${formatPeriod(lane.periodSeconds)}; ω ${formatRate(lane.cadence)}/s`}
              >
                <b>{lane.scale}</b>
                <div className="phase-lane-track"><i /><em /></div>
                <strong>{percent(lane.phase)}</strong>
                <small>period {formatPeriod(lane.periodSeconds)} <i>ω {formatRate(lane.cadence)}/s</i></small>
              </div>
            ))}
          </div>
        )
        : <BoundaryAlignment plan={plan} beat={beat} />}
      <p className="phase-help">{mode === 'normalized'
        ? 'Equal-width rulers show where each clock is inside its own cycle.'
        : 'Shared time reveals which beat, bar, phrase, section, and form boundaries coincide.'}</p>
    </div>
  );
}

function BoundaryAlignment({ plan, beat }: { plan: CompositionPlan; beat: number }) {
  const rows = phaseBoundaryData(plan);
  const left = 96;
  const right = 650;
  const width = right - left;
  const boundedBeat = Math.max(0, Math.min(plan.durationBeats, beat));
  const beatX = left + boundedBeat / plan.durationBeats * width;
  return (
    <svg className="phase-alignment" viewBox="0 0 720 250" role="img" aria-label="Actual-time multiscale boundary alignment">
      <text x={left} y="19" className="alignment-caption">ACTUAL TIME</text>
      <text x={right} y="19" textAnchor="end" className="alignment-caption">{formatClock(plan.durationBeats * 60 / plan.spec.bpm)}</text>
      {rows.map((row, index) => {
        const y = 49 + index * 39;
        const color = SCALE_COLOR[row.scale];
        const previous = [...row.boundaries].reverse().find((boundary) => boundary <= boundedBeat) ?? 0;
        const next = row.boundaries.find((boundary) => boundary > boundedBeat) ?? plan.durationBeats;
        const previousX = left + previous / plan.durationBeats * width;
        const nextX = left + next / plan.durationBeats * width;
        return (
          <g key={row.scale} style={{ '--phase-color': color } as CSSProperties}>
            <text x="12" y={y + 4} className="alignment-scale">{row.scale.toUpperCase()}</text>
            <line x1={left} y1={y} x2={right} y2={y} className="alignment-track" />
            <line x1={previousX} y1={y} x2={nextX} y2={y} className="alignment-active-cycle" />
            {row.boundaries.map((boundary, boundaryIndex) => {
              const x = left + boundary / plan.durationBeats * width;
              return row.scale === 'beat'
                ? <circle key={boundaryIndex} cx={x} cy={y} r="1.25" className="alignment-beat" />
                : <line key={boundaryIndex} x1={x} y1={y - 7} x2={x} y2={y + 7} className="alignment-boundary" />;
            })}
          </g>
        );
      })}
      <line x1={beatX} y1="30" x2={beatX} y2="223" className="alignment-now" />
      <path d={`M ${beatX - 5} 29 L ${beatX + 5} 29 L ${beatX} 36 Z`} className="alignment-now-head" />
      <text x={Math.min(right - 4, beatX + 7)} y="238" className="alignment-now-label">NOW · beat {boundedBeat.toFixed(2)}</text>
    </svg>
  );
}

function formatPeriod(seconds: number): string {
  if (!Number.isFinite(seconds)) return '—';
  if (seconds < 1) return `${seconds.toFixed(3).replace(/^0/, '')} s`;
  if (seconds < 10) return `${seconds.toFixed(1)} s`;
  return `${seconds.toFixed(0)} s`;
}

function formatClock(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;
}

function formatRate(value: number): string {
  return value.toFixed(value < 0.1 ? 3 : value < 1 ? 2 : 1).replace(/^0/, '');
}

function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}
