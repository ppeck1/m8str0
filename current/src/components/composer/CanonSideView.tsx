import { useState, type PointerEvent } from 'react';
import type { CompositionPlan, MusicalPresentationState, MusicalStateSnapshot } from '../../types/composition';
import { CanonSpatialView, type SpatialProjectionMode } from './CanonSpatialView';

interface CanonSideViewProps {
  plan: CompositionPlan;
  beat: number;
  state: MusicalPresentationState;
  onSeek: (beat: number) => void;
}

type SideProjectionMode = 'layers' | 'whole' | 'overlay';
type LongitudinalViewMode = 'side-2d' | SpatialProjectionMode;

const LEFT = 112;
const RIGHT = 1180;
const WIDTH = RIGHT - LEFT;
const VOICE_Y = { melody: 174, pad: 205, bass: 236, pulse: 264 } as const;
const VOICE_COLOR = {
  melody: 'var(--composer-mint)', pad: 'var(--composer-violet)',
  bass: 'var(--composer-orange)', pulse: 'var(--composer-red)',
} as const;

export function CanonSideView({ plan, beat, state, onSeek }: CanonSideViewProps) {
  const [viewMode, setViewMode] = useState<LongitudinalViewMode>('time-body');

  return (
    <section className="composer-card side-card" aria-label="CANON longitudinal and spatial trajectory view">
      <header className="composer-card-header">
        <div>
          <span className="eyebrow">LONGITUDINAL · MUSICAL OBJECT + FEASIBLE TERRAIN</span>
          <h2>{viewMode === 'time-body'
            ? 'Time body · orbitable 3D composition'
            : viewMode === 'state-terrain'
              ? 'State terrain · trajectory through K'
              : 'Analytical side projection'}</h2>
        </div>
        <div className="side-header-actions">
          <div className="longitudinal-view-switcher" aria-label="Longitudinal and spatial view">
            {(['side-2d', 'time-body', 'state-terrain'] as LongitudinalViewMode[]).map((mode) => (
              <button key={mode} className={viewMode === mode ? 'active' : ''} onClick={() => setViewMode(mode)}>
                {mode === 'side-2d' ? 'Side 2D' : mode === 'time-body' ? 'Time Body 3D' : 'State Terrain 3D'}
              </button>
            ))}
          </div>
          <span className="status-chip subtle">slice x̂(t) → transverse</span>
        </div>
      </header>

      {viewMode === 'side-2d'
        ? <CanonSideProjection plan={plan} beat={beat} state={state} onSeek={onSeek} />
        : <CanonSpatialView plan={plan} beat={beat} state={state} mode={viewMode} onSeek={onSeek} />}
    </section>
  );
}

export function CanonSideProjection({ plan, beat, state, onSeek }: CanonSideViewProps) {
  const [projection, setProjection] = useState<SideProjectionMode>('whole');
  const x = (value: number) => LEFT + value / plan.durationBeats * WIDTH;
  const playheadX = x(Math.max(0, Math.min(beat, plan.durationBeats)));
  const handleSeek = (event: PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const localX = (event.clientX - rect.left) / rect.width * 1220;
    onSeek(Math.max(0, Math.min(plan.durationBeats, (localX - LEFT) / WIDTH * plan.durationBeats)));
  };
  return (
    <div className="side-projection-embedded">
      <div className="side-embedded-toolbar">
        <span>{projection === 'layers' ? 'FORM + SCORE + K' : projection === 'whole' ? 'COMPOSITE BODY' : 'BODY + SCORE EVENTS'}</span>
        <div className="side-projection-switcher nodrag" aria-label="Side projection detail">
          {(['layers', 'whole', 'overlay'] as SideProjectionMode[]).map((mode) => (
            <button key={mode} className={projection === mode ? 'active' : ''} onClick={() => setProjection(mode)}>
              {mode === 'layers' ? 'Layers' : mode === 'whole' ? 'Whole' : 'Overlay'}
            </button>
          ))}
        </div>
      </div>
      <div className="side-scroll nowheel">
        <svg
          className={`canon-side side-${projection}`}
          viewBox="0 0 1220 520"
          preserveAspectRatio="none"
          onPointerDown={handleSeek}
          role="img"
          aria-label={projection === 'layers'
            ? 'Form, note, musical plane, and CANON metric timeline'
            : 'Composite musical body over time with a transverse playhead slice'}
        >
          <defs>
            <linearGradient id="wholeBodyFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--composer-mint)" stopOpacity="0.68" />
              <stop offset="0.5" stopColor="var(--composer-blue)" stopOpacity="0.28" />
              <stop offset="1" stopColor="var(--composer-violet)" stopOpacity="0.58" />
            </linearGradient>
            <filter id="wholeBodyGlow"><feGaussianBlur stdDeviation="7" /></filter>
          </defs>
          <rect x="0" y="0" width="1220" height="520" className="side-bg" />

          {projection === 'layers'
            ? <LayerProjection plan={plan} x={x} />
            : <CompositeProjection plan={plan} x={x} overlay={projection === 'overlay'} />}

          <CurrentSlice state={state} x={playheadX} composite={projection !== 'layers'} />
        </svg>
      </div>
    </div>
  );
}

function LayerProjection({ plan, x }: { plan: CompositionPlan; x: (beat: number) => number }) {
  const phraseStarts = new Set(plan.phrases.map((phrase) => phrase.startBar));
  const densityCeiling = plan.constraints.find((constraint) => constraint.metric === 'density' && constraint.max !== undefined)?.max;
  const headroomFloor = plan.constraints.find((constraint) => constraint.metric === 'headroom' && constraint.min !== undefined && constraint.id !== 'feasible-headroom-floor')?.min
    ?? plan.constraints.find((constraint) => constraint.metric === 'headroom' && constraint.min !== undefined)?.min;
  return (
    <>
      <SectionBands plan={plan} x={x} bottom={496} />
      {Array.from({ length: plan.spec.bars + 1 }, (_, bar) => (
        <g key={bar}>
          <line x1={x(bar * plan.spec.beatsPerBar)} y1="88" x2={x(bar * plan.spec.beatsPerBar)} y2="496" className={phraseStarts.has(bar) ? 'bar-line phrase' : 'bar-line'} />
          {bar < plan.spec.bars && <text x={x(bar * plan.spec.beatsPerBar) + 4} y="105" className="bar-label">{bar + 1}</text>}
        </g>
      ))}

      <LaneLabel y={62} title="FORM" /><LaneLabel y={122} title="HARMONY" />
      <LaneLabel y={178} title="MELODY" /><LaneLabel y={208} title="PAD" />
      <LaneLabel y={239} title="BASS" /><LaneLabel y={268} title="PULSE" />
      <LaneLabel y={323} title="MUSICAL" /><LaneLabel y={419} title="CANON" />

      {plan.states.filter((state) => Math.abs(state.beat % plan.spec.beatsPerBar) < 0.001).map((state) => (
        <text key={`chord-${state.bar}`} x={x(state.beat) + 5} y="126" className="chord-label">{state.chord}</text>
      ))}
      {plan.events.map((event) => {
        const eventWidth = Math.max(1.5, x(event.startBeat + event.durationBeats) - x(event.startBeat));
        return <rect key={event.id} x={x(event.startBeat)} y={VOICE_Y[event.voice] - 10} width={eventWidth} height={event.voice === 'pulse' ? 7 : 15} rx="3" fill={VOICE_COLOR[event.voice]} opacity={0.22 + event.velocity * 0.75} />;
      })}

      {densityCeiling !== undefined && <KBoundary y={valueY(298, 58)(densityCeiling)} label={`K density ceiling ${Math.round(densityCeiling * 100)}%`} />}
      <TrajectoryPath states={plan.states} x={x} y={valueY(298, 58)} selector={(state) => state.energy} color="var(--composer-red)" />
      <TrajectoryPath states={plan.states} x={x} y={valueY(298, 58)} selector={(state) => state.density} color="var(--composer-orange)" dash="4 4" />
      <TrajectoryPath states={plan.states} x={x} y={valueY(298, 58)} selector={(state) => state.spectralWidth} color="var(--composer-blue)" dash="2 5" />
      <text x={LEFT + 8} y="372" className="side-legend"><tspan fill="var(--composer-red)">energy</tspan><tspan fill="var(--composer-orange)"> · density</tspan><tspan fill="var(--composer-blue)"> · spectrum</tspan></text>

      {headroomFloor !== undefined && <KBoundary y={valueY(394, 72)(headroomFloor)} label={`K Ωᵥ floor ${Math.round(headroomFloor * 100)}%`} />}
      <TrajectoryPath states={plan.states} x={x} y={valueY(394, 72)} selector={(state) => state.metrics.coherence} color="var(--composer-mint)" />
      <TrajectoryPath states={plan.states} x={x} y={valueY(394, 72)} selector={(state) => state.metrics.accessibleFutures} color="var(--composer-violet)" />
      <TrajectoryPath states={plan.states} x={x} y={valueY(394, 72)} selector={(state) => state.metrics.headroom} color="var(--composer-blue)" />
      <TrajectoryPath states={plan.states} x={x} y={valueY(394, 72)} selector={(state) => state.metrics.pressure} color="var(--composer-orange)" dash="5 4" />
      <TrajectoryPath states={plan.states} x={x} y={valueY(394, 72)} selector={(state) => state.metrics.mismatchGradient} color="var(--composer-red)" dash="2 4" />
      <text x={LEFT + 8} y="484" className="side-legend"><tspan fill="var(--composer-mint)">Cₓ</tspan><tspan fill="var(--composer-violet)"> · Aₛ</tspan><tspan fill="var(--composer-blue)"> · Ωᵥ</tspan><tspan fill="var(--composer-orange)"> · Π</tspan><tspan fill="var(--composer-red)"> · Γ</tspan></text>
    </>
  );
}

function CompositeProjection({
  plan,
  x,
  overlay,
}: {
  plan: CompositionPlan;
  x: (beat: number) => number;
  overlay: boolean;
}) {
  const states = plan.states;
  return (
    <>
      <SectionBands plan={plan} x={x} bottom={370} compact />
      <LaneLabel y={62} title="FORM" />
      <text x={LEFT + 2} y="108" className="whole-object-title">MUSICAL OBJECT OVER TIME</text>
      <text x={RIGHT} y="108" textAnchor="end" className="whole-object-caption">center register · height spectrum · thickness density · intensity energy</text>

      {states.slice(0, -1).map((state, index) => {
        const next = states[index + 1]!;
        const center = bodyCenter(state);
        const nextCenter = bodyCenter(next);
        const radius = bodyOuterRadius(state);
        const nextRadius = bodyOuterRadius(next);
        const halo = 2 * Math.max(radius, nextRadius) + (state.metrics.accessibleFutures + next.metrics.accessibleFutures) * 13;
        return <line key={`halo-${state.beat}`} x1={x(state.beat)} y1={center} x2={x(next.beat)} y2={nextCenter} stroke="var(--composer-violet)" strokeWidth={halo} opacity={0.025 + state.metrics.accessibleFutures * 0.045} filter="url(#wholeBodyGlow)" />;
      })}

      {states.slice(0, -1).map((state, index) => {
        const next = states[index + 1]!;
        return <polygon key={`outer-${state.beat}`} points={ribbonSegment(state, next, x, bodyOuterRadius)} className="whole-outer-segment" opacity={0.1 + state.energy * 0.11} />;
      })}
      {states.slice(0, -1).map((state, index) => {
        const next = states[index + 1]!;
        return <polygon key={`inner-${state.beat}`} points={ribbonSegment(state, next, x, bodyInnerRadius)} fill="url(#wholeBodyFill)" opacity={0.25 + state.energy * 0.55} />;
      })}

      {states.slice(0, -1).map((state, index) => {
        const next = states[index + 1]!;
        const top = edgePoint(state, index, -1);
        const nextTop = edgePoint(next, index + 1, -1);
        const bottom = edgePoint(state, index, 1);
        const nextBottom = edgePoint(next, index + 1, 1);
        const opacity = 0.2 + (state.metrics.headroom + next.metrics.headroom) * 0.34;
        return (
          <g key={`edge-${state.beat}`} className="whole-boundary" opacity={opacity}>
            <line x1={x(state.beat)} y1={top} x2={x(next.beat)} y2={nextTop} />
            <line x1={x(state.beat)} y1={bottom} x2={x(next.beat)} y2={nextBottom} />
          </g>
        );
      })}

      <TrajectoryPath states={states} x={x} y={(value) => value} selector={bodyCenter} color="var(--composer-mint)" className="whole-centerline" />
      <TrajectoryPath states={states} x={x} y={(value) => value} selector={(state) => bodyCenter(state) + (state.tension - 0.5) * bodyInnerRadius(state) * 0.72} color="var(--composer-orange)" className="whole-tonal-stripe" />
      <TrajectoryPath states={states} x={x} y={(value) => value} selector={(state) => bodyCenter(state) - (1 - state.metrics.coherence) * bodyInnerRadius(state) * 0.72} color="var(--composer-blue)" className="whole-coherence-stripe" />
      <TrajectoryPath states={states} x={x} y={(value) => value} selector={(state) => bodyCenter(state) + (1 - state.metrics.coherence) * bodyInnerRadius(state) * 0.72} color="var(--composer-violet)" className="whole-coherence-stripe" />

      {overlay && <ScoreOverlay plan={plan} x={x} />}
      <CompositeLegend />
      <NestingHistory plan={plan} x={x} />
    </>
  );
}

function ScoreOverlay({ plan, x }: { plan: CompositionPlan; x: (beat: number) => number }) {
  return (
    <g className="score-overlay">
      {plan.events.map((event) => {
        const snapshot = nearestSnapshot(plan.states, event.startBeat);
        const pitch = event.midiNotes.reduce((sum, note) => sum + note, 0) / Math.max(1, event.midiNotes.length);
        const y = clampRange(bodyCenter(snapshot) - (pitch - snapshot.planes.tonal.register) * 1.15, 122, 344);
        const width = Math.max(1.4, x(event.startBeat + event.durationBeats) - x(event.startBeat));
        return <rect key={`overlay-${event.id}`} x={x(event.startBeat)} y={y - 2.5} width={width} height={event.voice === 'pad' ? 6 : 4} rx="2" fill={VOICE_COLOR[event.voice]} opacity={0.3 + event.velocity * 0.48} />;
      })}
    </g>
  );
}

function CompositeLegend() {
  return (
    <g className="composite-legend" transform={`translate(${LEFT + 4} 357)`}>
      <text><tspan className="legend-register">— register center</tspan><tspan className="legend-density"> · density body</tspan><tspan className="legend-futures"> · Aₛ halo</tspan><tspan className="legend-headroom"> · Ωᵥ edge</tspan><tspan className="legend-mismatch"> · Γ deformation</tspan></text>
    </g>
  );
}

function NestingHistory({ plan, x }: { plan: CompositionPlan; x: (beat: number) => number }) {
  const rows = [
    { label: 'FORM', y: 392, values: [0, plan.durationBeats] },
    { label: 'SECTION', y: 414, values: [...plan.sections.map((section) => section.startBeat), plan.durationBeats] },
    { label: 'PHRASE', y: 436, values: [...plan.phrases.map((phrase) => phrase.startBeat), plan.durationBeats] },
    { label: 'BAR', y: 458, values: Array.from({ length: plan.spec.bars + 1 }, (_, index) => index * plan.spec.beatsPerBar) },
    { label: 'BEAT', y: 480, values: Array.from({ length: plan.durationBeats + 1 }, (_, index) => index) },
  ];
  return (
    <g className="nesting-history">
      <text x={LEFT} y="378" className="nesting-title">NESTED PHASE HISTORY · boundary density increases inward</text>
      {rows.map((row) => (
        <g key={row.label}>
          <text x="18" y={row.y + 3}>{row.label}</text>
          <line x1={LEFT} y1={row.y} x2={RIGHT} y2={row.y} />
          {row.values.map((value, index) => row.label === 'BEAT'
            ? <circle key={index} cx={x(value)} cy={row.y} r="1.05" />
            : <line key={index} x1={x(value)} y1={row.y - 4} x2={x(value)} y2={row.y + 4} />)}
        </g>
      ))}
    </g>
  );
}

function CurrentSlice({ state, x, composite }: { state: MusicalPresentationState; x: number; composite: boolean }) {
  const center = bodyCenter(state);
  const radius = bodyOuterRadius(state);
  return (
    <g className="current-slice" pointerEvents="none">
      <line x1={x} y1="28" x2={x} y2="500" className="playhead-line" />
      <path d={`M ${x - 6} 27 L ${x + 6} 27 L ${x} 36 Z`} className="playhead-head" />
      {composite && <ellipse cx={x} cy={center} rx={6 + state.metrics.accessibleFutures * 6} ry={radius} className="slice-ellipse" />}
      <text x={Math.min(RIGHT - 8, x + 9)} y={composite ? Math.max(118, center - radius - 9) : 20} className="slice-label">x̂(t) · transverse slice</text>
    </g>
  );
}

function SectionBands({
  plan,
  x,
  bottom,
  compact = false,
}: {
  plan: CompositionPlan;
  x: (beat: number) => number;
  bottom: number;
  compact?: boolean;
}) {
  return <>{plan.sections.map((section) => (
    <g key={section.id}>
      <rect x={x(section.startBeat)} y="34" width={x(section.startBeat + section.lengthBeats) - x(section.startBeat)} height={compact ? 44 : 54} fill={sectionTone(section.visualIndex)} opacity="0.13" />
      <line x1={x(section.startBeat)} y1="34" x2={x(section.startBeat)} y2={bottom} stroke={sectionTone(section.visualIndex)} opacity="0.3" />
      <text x={x(section.startBeat) + 8} y="56" className="section-name">{section.label}</text>
      <text x={x(section.startBeat) + 8} y="73" className="section-transform">{section.transformation}</text>
    </g>
  ))}</>;
}

function LaneLabel({ y, title }: { y: number; title: string }) {
  return <text x="18" y={y} className="lane-label">{title}</text>;
}

function KBoundary({ y, label }: { y: number; label: string }) {
  return <g className="k-boundary"><line x1={LEFT} y1={y} x2={RIGHT} y2={y} /><text x={RIGHT - 4} y={y - 4} textAnchor="end">{label}</text></g>;
}

function TrajectoryPath({
  states, x, y, selector, color, dash, className,
}: {
  states: MusicalStateSnapshot[];
  x: (beat: number) => number;
  y: (value: number) => number;
  selector: (state: MusicalStateSnapshot) => number;
  color: string;
  dash?: string;
  className?: string;
}) {
  const points = states.map((state) => `${x(state.beat)},${y(selector(state))}`).join(' ');
  return <polyline className={className} points={points} fill="none" stroke={color} strokeWidth="2.5" strokeDasharray={dash} vectorEffect="non-scaling-stroke" />;
}

function ribbonSegment(
  state: MusicalStateSnapshot,
  next: MusicalStateSnapshot,
  x: (beat: number) => number,
  radius: (state: MusicalStateSnapshot) => number,
): string {
  const currentRadius = radius(state);
  const nextRadius = radius(next);
  const currentCenter = bodyCenter(state);
  const nextCenter = bodyCenter(next);
  return `${x(state.beat)},${currentCenter - currentRadius} ${x(next.beat)},${nextCenter - nextRadius} ${x(next.beat)},${nextCenter + nextRadius} ${x(state.beat)},${currentCenter + currentRadius}`;
}

function edgePoint(state: MusicalStateSnapshot, index: number, direction: -1 | 1): number {
  const rhythmicRoughness = Math.sin(index * 2.17) * state.planes.temporal.rhythmicActivity * 3.8;
  const mismatchDeformation = Math.sin(index * 0.73 + 1.2) * state.metrics.mismatchGradient * 5.2;
  return bodyCenter(state) + direction * bodyOuterRadius(state) + direction * (rhythmicRoughness + mismatchDeformation);
}

function bodyCenter(state: MusicalStateSnapshot): number {
  return clampRange(244 - (state.planes.tonal.register - 62) * 4.1, 132, 322);
}

function bodyOuterRadius(state: MusicalStateSnapshot): number {
  return 24 + state.spectralWidth * 60;
}

function bodyInnerRadius(state: MusicalStateSnapshot): number {
  return 8 + state.density * 38;
}

function nearestSnapshot(states: MusicalStateSnapshot[], beat: number): MusicalStateSnapshot {
  let selected = states[0]!;
  for (const state of states) {
    if (state.beat > beat) break;
    selected = state;
  }
  return selected;
}

function valueY(base: number, height: number): (value: number) => number {
  return (value) => base + height - value * height;
}

function sectionTone(index: number): string {
  return `var(--composer-section-${index % 6})`;
}

function clampRange(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
