import type { CompositionPlan, MusicalStateSnapshot } from '../../types/composition';

interface CanonSideViewProps {
  plan: CompositionPlan;
  beat: number;
  onSeek: (beat: number) => void;
}

const LEFT = 112;
const RIGHT = 1180;
const WIDTH = RIGHT - LEFT;

const VOICE_Y = { melody: 174, pad: 205, bass: 236, pulse: 264 } as const;
const VOICE_COLOR = { melody: '#53d8c8', pad: '#7c5cbf', bass: '#f0a35b', pulse: '#ef6f8e' } as const;

export function CanonSideView({ plan, beat, onSeek }: CanonSideViewProps) {
  const x = (value: number) => LEFT + value / plan.durationBeats * WIDTH;
  const playheadX = x(Math.max(0, Math.min(beat, plan.durationBeats)));

  const handleSeek = (event: React.PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const localX = (event.clientX - rect.left) / rect.width * 1220;
    onSeek(Math.max(0, Math.min(plan.durationBeats, (localX - LEFT) / WIDTH * plan.durationBeats)));
  };

  return (
    <section className="composer-card side-card" aria-label="CANON side trajectory view">
      <header className="composer-card-header">
        <div>
          <span className="eyebrow">SIDE VIEW · LONGITUDINAL TRAJECTORY</span>
          <h2>State evolution across {plan.spec.bars} bars</h2>
        </div>
        <span className="status-chip subtle">click the timeline to inspect</span>
      </header>

      <div className="side-scroll">
        <svg className="canon-side" viewBox="0 0 1220 520" preserveAspectRatio="none" onPointerDown={handleSeek} role="img" aria-label="Form, note, musical plane, and CANON metric timeline">
          <rect x="0" y="0" width="1220" height="520" className="side-bg" />

          {plan.sections.map((section) => (
            <g key={section.id}>
              <rect x={x(section.startBeat)} y="34" width={x(section.startBeat + section.lengthBeats) - x(section.startBeat)} height="54" fill={section.color} opacity="0.13" />
              <line x1={x(section.startBeat)} y1="34" x2={x(section.startBeat)} y2="496" stroke={section.color} opacity="0.34" />
              <text x={x(section.startBeat) + 8} y="58" className="section-name">{section.label}</text>
              <text x={x(section.startBeat) + 8} y="76" className="section-transform">{section.transformation}</text>
            </g>
          ))}

          {Array.from({ length: plan.spec.bars + 1 }, (_, bar) => (
            <g key={bar}>
              <line x1={x(bar * plan.spec.beatsPerBar)} y1="88" x2={x(bar * plan.spec.beatsPerBar)} y2="496" className={bar % 4 === 0 ? 'bar-line phrase' : 'bar-line'} />
              {bar < plan.spec.bars && <text x={x(bar * plan.spec.beatsPerBar) + 4} y="105" className="bar-label">{bar + 1}</text>}
            </g>
          ))}

          <LaneLabel y={62} title="FORM" />
          <LaneLabel y={122} title="HARMONY" />
          <LaneLabel y={178} title="MELODY" />
          <LaneLabel y={208} title="PAD" />
          <LaneLabel y={239} title="BASS" />
          <LaneLabel y={268} title="PULSE" />
          <LaneLabel y={323} title="MUSICAL" />
          <LaneLabel y={419} title="CANON" />

          {plan.states.map((state) => (
            <text key={`chord-${state.bar}`} x={x(state.beat) + 5} y="126" className="chord-label">{state.chord}</text>
          ))}

          {plan.events.map((event) => {
            const eventWidth = Math.max(1.5, x(event.startBeat + event.durationBeats) - x(event.startBeat));
            return (
              <rect
                key={event.id}
                x={x(event.startBeat)} y={VOICE_Y[event.voice] - 10}
                width={eventWidth} height={event.voice === 'pulse' ? 7 : 15}
                rx="3" fill={VOICE_COLOR[event.voice]} opacity={0.22 + event.velocity * 0.75}
              />
            );
          })}

          <TrajectoryPath states={plan.states} x={x} y={valueY(298, 58)} selector={(state) => state.energy} color="#ef6f8e" />
          <TrajectoryPath states={plan.states} x={x} y={valueY(298, 58)} selector={(state) => state.density} color="#f0a35b" dash="4 4" />
          <TrajectoryPath states={plan.states} x={x} y={valueY(298, 58)} selector={(state) => state.spectralWidth} color="#72a9ff" dash="2 5" />
          <text x={LEFT + 8} y="372" className="side-legend"><tspan fill="#ef6f8e">energy</tspan><tspan fill="#f0a35b"> · density</tspan><tspan fill="#72a9ff"> · spectrum</tspan></text>

          <TrajectoryPath states={plan.states} x={x} y={valueY(394, 72)} selector={(state) => state.metrics.coherence} color="#53d8c8" />
          <TrajectoryPath states={plan.states} x={x} y={valueY(394, 72)} selector={(state) => state.metrics.accessibleFutures} color="#7c5cbf" />
          <TrajectoryPath states={plan.states} x={x} y={valueY(394, 72)} selector={(state) => state.metrics.headroom} color="#72a9ff" />
          <TrajectoryPath states={plan.states} x={x} y={valueY(394, 72)} selector={(state) => state.metrics.pressure} color="#f0a35b" dash="5 4" />
          <text x={LEFT + 8} y="484" className="side-legend"><tspan fill="#53d8c8">Cₓ</tspan><tspan fill="#7c5cbf"> · Aₛ</tspan><tspan fill="#72a9ff"> · Ωᵥ</tspan><tspan fill="#f0a35b"> · Π</tspan></text>

          <line x1={playheadX} y1="28" x2={playheadX} y2="500" className="playhead-line" />
          <path d={`M ${playheadX - 6} 27 L ${playheadX + 6} 27 L ${playheadX} 36 Z`} className="playhead-head" />
        </svg>
      </div>
    </section>
  );
}

function LaneLabel({ y, title }: { y: number; title: string }) {
  return <text x="18" y={y} className="lane-label">{title}</text>;
}

function TrajectoryPath({
  states, x, y, selector, color, dash,
}: {
  states: MusicalStateSnapshot[];
  x: (beat: number) => number;
  y: (value: number) => number;
  selector: (state: MusicalStateSnapshot) => number;
  color: string;
  dash?: string;
}) {
  const points = states.map((state) => `${x(state.beat)},${y(selector(state))}`).join(' ');
  return <polyline points={points} fill="none" stroke={color} strokeWidth="2.5" strokeDasharray={dash} vectorEffect="non-scaling-stroke" />;
}

function valueY(base: number, height: number): (value: number) => number {
  return (value) => base + height - value * height;
}
