import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { decisionAtBeat } from '../../composition/composer';
import {
  projectedConstraintPressure,
  voiceProjectionSeries,
  type VoiceProjectionSample,
} from '../../composition/visualProjections';
import type {
  CompositionPlan,
  CompositionVoice,
  MusicalPresentationState,
  MusicalStateSnapshot,
} from '../../types/composition';

export type SpatialProjectionMode = 'time-body' | 'state-terrain';
type BodyProjectionMode = 'composite' | 'voices';

interface CanonSpatialViewProps {
  plan: CompositionPlan;
  beat: number;
  state: MusicalPresentationState;
  mode: SpatialProjectionMode;
  onSeek: (beat: number) => void;
}

interface Vec3 { x: number; y: number; z: number }
interface ScreenPoint { x: number; y: number; depth: number }

const VOICES: CompositionVoice[] = ['melody', 'pad', 'bass', 'pulse'];
const VOICE_DEPTH: Record<CompositionVoice, number> = { melody: 86, pad: 28, bass: -28, pulse: -86 };

export function CanonSpatialView({ plan, beat, state, mode, onSeek }: CanonSpatialViewProps) {
  const [yaw, setYaw] = useState(-0.42);
  const [pitch, setPitch] = useState(-0.25);
  const [bodyMode, setBodyMode] = useState<BodyProjectionMode>('voices');
  const drag = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const voiceSeries = useMemo(() => voiceProjectionSeries(plan), [plan]);
  const project = (point: Vec3) => projectPoint(point, yaw, pitch);

  const handlePointerDown = (event: PointerEvent<SVGSVGElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
  };
  const handlePointerMove = (event: PointerEvent<SVGSVGElement>) => {
    if (!drag.current || drag.current.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.current.x;
    const dy = event.clientY - drag.current.y;
    drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    setYaw((value) => value + dx * 0.008);
    setPitch((value) => clamp(value - dy * 0.007, -1.05, 0.7));
  };
  const handlePointerUp = (event: PointerEvent<SVGSVGElement>) => {
    if (drag.current?.pointerId === event.pointerId) drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };
  const handleKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      setYaw((value) => value + (event.key === 'ArrowLeft' ? -0.12 : 0.12));
      event.preventDefault();
    }
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      setPitch((value) => clamp(value + (event.key === 'ArrowUp' ? 0.1 : -0.1), -1.05, 0.7));
      event.preventDefault();
    }
  };

  return (
    <div className="spatial-view-wrap">
      <div className="spatial-toolbar">
        <div>
          {mode === 'time-body' && (
            <div className="spatial-body-switcher" aria-label="Time body projection">
              <button className={bodyMode === 'voices' ? 'active' : ''} onClick={() => setBodyMode('voices')}>Voice bodies</button>
              <button className={bodyMode === 'composite' ? 'active' : ''} onClick={() => setBodyMode('composite')}>Composite</button>
            </div>
          )}
        </div>
        <span>drag to orbit · arrows rotate · click trajectory to seek</span>
        <button onClick={() => { setYaw(-0.42); setPitch(-0.25); }}>Reset camera</button>
      </div>
      <svg
        className="canon-spatial"
        viewBox="0 0 1220 520"
        role="img"
        aria-label={mode === 'time-body' ? 'Interactive three-dimensional longitudinal musical body' : 'Interactive three-dimensional CANON constraint terrain'}
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
      >
        <defs>
          <linearGradient id="spatialCompositeFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--composer-mint)" stopOpacity="0.82" />
            <stop offset="0.5" stopColor="var(--composer-blue)" stopOpacity="0.46" />
            <stop offset="1" stopColor="var(--composer-violet)" stopOpacity="0.7" />
          </linearGradient>
          <filter id="spatialGlow"><feGaussianBlur stdDeviation="5" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        <rect width="1220" height="520" className="spatial-bg" />
        {mode === 'time-body'
          ? <TimeBody plan={plan} beat={beat} state={state} voiceSeries={voiceSeries} bodyMode={bodyMode} project={project} onSeek={onSeek} />
          : <StateTerrain plan={plan} beat={beat} state={state} project={project} onSeek={onSeek} />}
      </svg>
      <div className="spatial-legend">
        {mode === 'time-body' ? (
          <>
            <span><b>x</b> time</span><span><b>y</b> register</span><span><b>z</b> spectral width / voice brightness</span>
            <span><b>thickness</b> density or occupancy</span><span><b>intensity</b> energy or velocity</span><span><b>distortion</b> Γ</span>
          </>
        ) : (
          <>
            <span><b>x</b> energy</span><span><b>y</b> tension / K pressure</span><span><b>z</b> spectral width</span>
            <span><b>trail</b> history H</span><span><b>branches</b> candidate futures</span><span><b>terrain</b> observable projection of K</span>
          </>
        )}
      </div>
    </div>
  );
}

function TimeBody({
  plan, beat, state, voiceSeries, bodyMode, project, onSeek,
}: {
  plan: CompositionPlan;
  beat: number;
  state: MusicalPresentationState;
  voiceSeries: Record<CompositionVoice, VoiceProjectionSample[]>;
  bodyMode: BodyProjectionMode;
  project: (point: Vec3) => ScreenPoint;
  onSeek: (beat: number) => void;
}) {
  const grid = timeBodyGrid(plan, project);
  const currentPoint = project(timeStatePoint(state, plan));
  return (
    <g className="time-body-scene">
      {grid}
      {bodyMode === 'composite'
        ? <CompositeBody plan={plan} project={project} />
        : <VoiceBodies plan={plan} series={voiceSeries} project={project} />}
      <circle cx={currentPoint.x} cy={currentPoint.y} r="12" className="spatial-current-halo" />
      <circle cx={currentPoint.x} cy={currentPoint.y} r="4.5" className="spatial-current-point" />
      <text x={currentPoint.x + 12} y={currentPoint.y - 12} className="spatial-current-label">x̂(t) · {beat.toFixed(2)} beats</text>
      {plan.states.map((snapshot) => {
        const point = project(timeStatePoint(snapshot, plan));
        return <circle key={`seek-${snapshot.beat}`} cx={point.x} cy={point.y} r="8" className="spatial-seek-point" onClick={(event) => { event.stopPropagation(); onSeek(snapshot.beat); }} />;
      })}
      <text x="24" y="31" className="spatial-scene-title">LONGITUDINAL 3D BODY · THE OBJECT</text>
      <text x="24" y="48" className="spatial-scene-subtitle">Orbit reveals register and spectral depth without discarding musical time.</text>
    </g>
  );
}

function CompositeBody({ plan, project }: { plan: CompositionPlan; project: (point: Vec3) => ScreenPoint }) {
  const projected = plan.states.map((state) => ({ state, point: project(timeStatePoint(state, plan)) }));
  return (
    <g className="spatial-composite-body">
      {projected.slice(0, -1).map((item, index) => {
        const next = projected[index + 1]!;
        const radius = 8 + item.state.density * 23 + Math.sin(index * 0.82) * item.state.metrics.mismatchGradient * 5;
        const nextRadius = 8 + next.state.density * 23 + Math.sin((index + 1) * 0.82) * next.state.metrics.mismatchGradient * 5;
        return (
          <g key={item.state.beat}>
            <line x1={item.point.x} y1={item.point.y} x2={next.point.x} y2={next.point.y} className="spatial-body-halo" strokeWidth={radius * 2 + item.state.metrics.accessibleFutures * 18} opacity={0.025 + item.state.metrics.accessibleFutures * 0.06} />
            <polygon points={screenRibbon(item.point, next.point, radius, nextRadius)} fill="url(#spatialCompositeFill)" opacity={0.28 + item.state.energy * 0.62} />
            <polygon points={screenRibbon(item.point, next.point, radius * 0.58, nextRadius * 0.58)} className="spatial-tension-surface" opacity={item.state.tension * 0.3} />
            <line x1={item.point.x} y1={item.point.y} x2={next.point.x} y2={next.point.y} className="spatial-body-edge" opacity={0.2 + item.state.metrics.headroom * 0.68} />
          </g>
        );
      })}
    </g>
  );
}

function VoiceBodies({
  plan, series, project,
}: {
  plan: CompositionPlan;
  series: Record<CompositionVoice, VoiceProjectionSample[]>;
  project: (point: Vec3) => ScreenPoint;
}) {
  return (
    <g className="spatial-voice-bodies">
      {VOICES.map((voice) => {
        const samples = series[voice];
        return (
          <g key={voice} className={`spatial-voice spatial-voice-${voice}`}>
            {samples.slice(0, -1).map((sample, index) => {
              const next = samples[index + 1]!;
              if (!sample.active && !next.active) return null;
              const point = project(timeVoicePoint(sample, plan));
              const nextPoint = project(timeVoicePoint(next, plan));
              const radius = Math.max(2, 3 + sample.occupancy * 14 + Math.sin(index * 1.13) * plan.states[index]!.metrics.mismatchGradient * 3.5);
              const nextRadius = Math.max(2, 3 + next.occupancy * 14 + Math.sin((index + 1) * 1.13) * plan.states[index + 1]!.metrics.mismatchGradient * 3.5);
              return (
                <g key={`${voice}-${sample.beat}`}>
                  <polygon points={screenRibbon(point, nextPoint, radius, nextRadius)} className="spatial-voice-segment" opacity={0.2 + Math.max(sample.velocity, next.velocity) * 0.72} />
                  {(sample.onsetActivity > 0.2 || next.onsetActivity > 0.2) && <circle cx={point.x} cy={point.y} r={2 + sample.onsetActivity * 3} className="spatial-voice-onset" />}
                </g>
              );
            })}
          </g>
        );
      })}
      <g className="spatial-voice-labels" transform="translate(1020 60)">
        {VOICES.map((voice, index) => <text key={voice} y={index * 18} className={`spatial-voice-${voice}`}>— {voice.toUpperCase()}</text>)}
      </g>
    </g>
  );
}

function StateTerrain({
  plan, beat, state, project, onSeek,
}: {
  plan: CompositionPlan;
  beat: number;
  state: MusicalPresentationState;
  project: (point: Vec3) => ScreenPoint;
  onSeek: (beat: number) => void;
}) {
  const cells = terrainCells(plan, state, project);
  const current = project(terrainStatePoint(state));
  const priorStates = plan.states.filter((snapshot) => snapshot.beat <= beat);
  const futureStates = plan.states.filter((snapshot) => snapshot.beat >= beat);
  const decision = decisionAtBeat(plan, beat);
  const visibleConstraints = plan.constraints.filter((constraint) => ['density', 'spectralWidth', 'headroom', 'tension'].includes(constraint.metric)).slice(0, 4);
  return (
    <g className="state-terrain-scene">
      <text x="24" y="31" className="spatial-scene-title">STATE TERRAIN · THE FEASIBLE SET K</text>
      <text x="24" y="48" className="spatial-scene-subtitle">A diagnostic projection: valleys preserve options; slopes approach active boundaries.</text>
      {cells.map((cell) => <polygon key={cell.id} points={cell.points} className={`terrain-cell pressure-${cell.band}`} opacity={0.17 + cell.pressure * 0.34} />)}
      {terrainGridLines(plan, state, project)}
      <polyline points={priorStates.map((snapshot) => screenString(project(terrainStatePoint(snapshot)))).join(' ')} className="terrain-history-path" />
      <polyline points={futureStates.map((snapshot) => screenString(project(terrainStatePoint(snapshot)))).join(' ')} className="terrain-future-path" />
      {decision?.candidates.map((candidate) => {
        const target = project({
          x: (candidate.proposedState.energetic.energy - 0.5) * 560,
          y: (candidate.proposedState.tonal.harmonicTension - 0.42) * 270,
          z: (candidate.proposedState.spectral.spectralWidth - 0.5) * 430,
        });
        const invalid = candidate.constraintEvaluations.some((evaluation) => evaluation.hardViolation);
        return (
          <g key={candidate.id} className={invalid ? 'terrain-candidate invalid' : 'terrain-candidate'}>
            <line x1={current.x} y1={current.y} x2={target.x} y2={target.y} />
            <circle cx={target.x} cy={target.y} r="5" />
            <text x={target.x + 7} y={target.y - 5}>{candidate.transformation}</text>
          </g>
        );
      })}
      {plan.states.map((snapshot) => {
        const point = project(terrainStatePoint(snapshot));
        return <circle key={`terrain-seek-${snapshot.beat}`} cx={point.x} cy={point.y} r="8" className="spatial-seek-point" onClick={(event) => { event.stopPropagation(); onSeek(snapshot.beat); }} />;
      })}
      <circle cx={current.x} cy={current.y} r="13" className="spatial-current-halo" />
      <circle cx={current.x} cy={current.y} r="5" className="spatial-current-point" />
      <text x={current.x + 12} y={current.y - 12} className="spatial-current-label">x̂(t)</text>
      <g className="terrain-constraint-key" transform="translate(930 355)">
        <text className="terrain-key-title">VISIBLE K BOUNDARIES</text>
        {visibleConstraints.map((constraint, index) => <text key={constraint.id} y={20 + index * 15}>— {constraint.label}</text>)}
      </g>
    </g>
  );
}

function timeBodyGrid(plan: CompositionPlan, project: (point: Vec3) => ScreenPoint) {
  const registerLines = [42, 54, 66, 78, 90];
  const spectralLines = [0.15, 0.5, 0.85];
  return (
    <g className="spatial-grid">
      {registerLines.map((register) => {
        const from = project({ x: -430, y: (register - 62) * 4.2, z: -118 });
        const to = project({ x: 430, y: (register - 62) * 4.2, z: -118 });
        return <line key={`register-${register}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} />;
      })}
      {spectralLines.map((spectrum) => {
        const from = project({ x: -430, y: -84, z: (spectrum - 0.5) * 235 });
        const to = project({ x: 430, y: -84, z: (spectrum - 0.5) * 235 });
        return <line key={`spectrum-${spectrum}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} />;
      })}
      {plan.sections.map((section) => {
        const x = (section.startBeat / plan.durationBeats - 0.5) * 860;
        const from = project({ x, y: -88, z: -120 });
        const to = project({ x, y: 128, z: 120 });
        return <line key={section.id} x1={from.x} y1={from.y} x2={to.x} y2={to.y} className="spatial-section-plane" />;
      })}
      <text x="1088" y="475">TIME →</text><text x="34" y="478">REGISTER ↕ · SPECTRAL DEPTH</text>
    </g>
  );
}

function terrainCells(plan: CompositionPlan, state: MusicalPresentationState, project: (point: Vec3) => ScreenPoint) {
  const cells: Array<{ id: string; points: string; pressure: number; band: 'low' | 'medium' | 'high' }> = [];
  const xSteps = 9;
  const zSteps = 7;
  for (let xi = 0; xi < xSteps; xi += 1) {
    for (let zi = 0; zi < zSteps; zi += 1) {
      const corners = [[xi, zi], [xi + 1, zi], [xi + 1, zi + 1], [xi, zi + 1]].map(([xIndex, zIndex]) => {
        const energy = xIndex! / xSteps;
        const spectrum = zIndex! / zSteps;
        const pressure = projectedConstraintPressure(plan, state, energy, spectrum);
        return {
          point: project({ x: (energy - 0.5) * 560, y: (pressure - 0.38) * 230 - 80, z: (spectrum - 0.5) * 430 }),
          pressure,
        };
      });
      const pressure = corners.reduce((sum, corner) => sum + corner.pressure, 0) / corners.length;
      cells.push({
        id: `${xi}-${zi}`,
        points: corners.map((corner) => screenString(corner.point)).join(' '),
        pressure,
        band: pressure > 0.66 ? 'high' : pressure > 0.34 ? 'medium' : 'low',
      });
    }
  }
  return cells;
}

function terrainGridLines(plan: CompositionPlan, state: MusicalPresentationState, project: (point: Vec3) => ScreenPoint) {
  const lines: Array<{ id: string; points: string }> = [];
  for (let index = 0; index <= 8; index += 1) {
    const energy = index / 8;
    const points = Array.from({ length: 17 }, (_, step) => {
      const spectrum = step / 16;
      const pressure = projectedConstraintPressure(plan, state, energy, spectrum);
      return screenString(project({ x: (energy - 0.5) * 560, y: (pressure - 0.38) * 230 - 80, z: (spectrum - 0.5) * 430 }));
    });
    lines.push({ id: `energy-${index}`, points: points.join(' ') });
  }
  for (let index = 0; index <= 6; index += 1) {
    const spectrum = index / 6;
    const points = Array.from({ length: 17 }, (_, step) => {
      const energy = step / 16;
      const pressure = projectedConstraintPressure(plan, state, energy, spectrum);
      return screenString(project({ x: (energy - 0.5) * 560, y: (pressure - 0.38) * 230 - 80, z: (spectrum - 0.5) * 430 }));
    });
    lines.push({ id: `spectrum-${index}`, points: points.join(' ') });
  }
  return <g className="terrain-grid">{lines.map((line) => <polyline key={line.id} points={line.points} />)}</g>;
}

function timeStatePoint(state: MusicalStateSnapshot, plan: CompositionPlan): Vec3 {
  return {
    x: (state.beat / plan.durationBeats - 0.5) * 860,
    y: (state.planes.tonal.register - 62) * 4.2,
    z: (state.spectralWidth - 0.5) * 235,
  };
}

function timeVoicePoint(sample: VoiceProjectionSample, plan: CompositionPlan): Vec3 {
  return {
    x: (sample.beat / plan.durationBeats - 0.5) * 860,
    y: (sample.registerCenter - 62) * 4.2,
    z: (sample.spectralCenter - 0.5) * 130 + VOICE_DEPTH[sample.voice],
  };
}

function terrainStatePoint(state: MusicalStateSnapshot): Vec3 {
  return {
    x: (state.energy - 0.5) * 560,
    y: (state.tension - 0.42) * 270,
    z: (state.spectralWidth - 0.5) * 430,
  };
}

function projectPoint(point: Vec3, yaw: number, pitch: number): ScreenPoint {
  const cosYaw = Math.cos(yaw);
  const sinYaw = Math.sin(yaw);
  const yawX = point.x * cosYaw - point.z * sinYaw;
  const yawZ = point.x * sinYaw + point.z * cosYaw;
  const cosPitch = Math.cos(pitch);
  const sinPitch = Math.sin(pitch);
  const pitchY = point.y * cosPitch - yawZ * sinPitch;
  const depth = point.y * sinPitch + yawZ * cosPitch;
  const perspective = 760 / Math.max(420, 760 + depth);
  return { x: 610 + yawX * perspective, y: 275 - pitchY * perspective, depth };
}

function screenRibbon(from: ScreenPoint, to: ScreenPoint, fromRadius: number, toRadius: number): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.max(0.001, Math.hypot(dx, dy));
  const nx = -dy / length;
  const ny = dx / length;
  return [
    `${from.x + nx * fromRadius},${from.y + ny * fromRadius}`,
    `${to.x + nx * toRadius},${to.y + ny * toRadius}`,
    `${to.x - nx * toRadius},${to.y - ny * toRadius}`,
    `${from.x - nx * fromRadius},${from.y - ny * fromRadius}`,
  ].join(' ');
}

function screenString(point: ScreenPoint): string {
  return `${point.x.toFixed(2)},${point.y.toFixed(2)}`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
