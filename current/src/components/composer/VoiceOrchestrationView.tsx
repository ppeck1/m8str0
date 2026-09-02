import { orchestrationCongestion, voiceProjectionAtBeat, type VoiceProjectionSample } from '../../composition/visualProjections';
import type { CompositionPlan } from '../../types/composition';

export type ComposerViewDensity = 'compact' | 'standard' | 'detailed';

export interface VoiceOrchestrationOptions {
  showOverlap?: boolean;
  showInactive?: boolean;
  showOnsets?: boolean;
  showLabels?: boolean;
}

interface VoiceOrchestrationViewProps {
  plan: CompositionPlan;
  beat: number;
  density?: ComposerViewDensity;
  options?: VoiceOrchestrationOptions;
}

interface Footprint {
  sample: VoiceProjectionSample;
  x: number;
  y: number;
  width: number;
  height: number;
}

const LEFT = 96;
const RIGHT = 724;
const TOP = 24;
const BOTTOM = 246;

export function VoiceOrchestrationView({
  plan,
  beat,
  density = 'detailed',
  options = {},
}: VoiceOrchestrationViewProps) {
  const samples = voiceProjectionAtBeat(plan, beat);
  const showOverlap = options.showOverlap !== false;
  const showInactive = density !== 'compact' && options.showInactive !== false;
  const showOnsets = density !== 'compact' && (options.showOnsets ?? density === 'detailed');
  const showLabels = options.showLabels !== false;
  const visible = samples.filter((sample) => sample.active || showInactive);
  const footprints = visible.map(toFootprint);
  const intersections = showOverlap ? footprintIntersections(footprints) : [];
  const overlap = orchestrationCongestion(samples);

  return (
    <div className={`voice-orchestration density-${density}`}>
      <div className="voice-orchestration-summary">
        <span>{samples.filter((sample) => sample.active).length}/4 voices active</span>
        <strong>register + spectral overlap {percent(overlap)}</strong>
      </div>
      <svg className="voice-footprint-chart" viewBox="0 0 760 282" role="img" aria-label="Register and estimated spectral footprint of each composition voice">
        {density !== 'compact' && [36, 48, 60, 72, 84, 96].map((midi) => {
          const y = registerY(midi);
          return (
            <g key={midi}>
              <line x1={LEFT} y1={y} x2={RIGHT} y2={y} className="voice-register-line" />
              <text x={LEFT - 12} y={y + 3} textAnchor="end" className="voice-note-label"><title>MIDI {midi}</title>{noteName(midi)}</text>
            </g>
          );
        })}
        {density === 'detailed' && [0.25, 0.5, 0.75].map((value) => (
          <line key={value} x1={spectralX(value)} y1={TOP} x2={spectralX(value)} y2={BOTTOM} className="voice-spectral-line" />
        ))}

        {intersections.map((intersection) => (
          <g key={intersection.id} className="voice-overlap-region">
            <rect x={intersection.x} y={intersection.y} width={intersection.width} height={intersection.height} rx="4" />
            {density === 'detailed' && intersection.width > 44 && intersection.height > 14 && <text x={intersection.x + intersection.width / 2} y={intersection.y + intersection.height / 2 + 3} textAnchor="middle">OVERLAP</text>}
          </g>
        ))}

        {footprints.map(({ sample, x, y, width, height }) => (
          <g key={sample.voice} className={`voice-footprint voice-${sample.voice}${sample.active ? ' active' : ' inactive'}`}>
            <title>{sample.voice}: {noteName(sample.lowRegister)}–{noteName(sample.highRegister)} (MIDI {sample.lowRegister.toFixed(0)}–{sample.highRegister.toFixed(0)}), spectral center {percent(sample.spectralCenter)}, estimated spread {percent(sample.spectralSpread)}, velocity {percent(sample.velocity)}</title>
            <rect
              x={x}
              y={y}
              width={width}
              height={height}
              rx={Math.min(10, height / 3)}
              className="voice-footprint-body"
              opacity={sample.active ? 0.22 + sample.velocity * 0.62 : 0.08}
              strokeWidth={0.8 + sample.continuity * 2.2}
              strokeDasharray={sample.continuity < 0.34 ? '4 4' : undefined}
            />
            {showOnsets && sample.onsetActivity > 0.05 && <OnsetNotches x={x} y={y} width={width} height={height} amount={sample.onsetActivity} />}
            {showLabels && (density !== 'compact' || sample.active) && (
              <text x={x + width / 2} y={y + height / 2 + 3} textAnchor="middle" className="voice-footprint-label">
                {density === 'compact' ? sample.voice.slice(0, 3).toUpperCase() : sample.voice.toUpperCase()}
              </text>
            )}
          </g>
        ))}

        <text x={LEFT} y="270" className="voice-spectrum-label">DARK / NARROW</text>
        <text x={(LEFT + RIGHT) / 2} y="270" textAnchor="middle" className="voice-spectrum-title">SPECTRAL SPACE · WIDTH ESTIMATE</text>
        <text x={RIGHT} y="270" textAnchor="end" className="voice-spectrum-label">BRIGHT / WIDE</text>
      </svg>
    </div>
  );
}

function OnsetNotches({ x, y, width, height, amount }: { x: number; y: number; width: number; height: number; amount: number }) {
  const notchCount = Math.max(1, Math.round(amount * 4));
  return <g className="voice-onset-notches">{Array.from({ length: notchCount }, (_, index) => {
    const notchX = x + width * (index + 1) / (notchCount + 1);
    return <path key={index} d={`M ${notchX - 3} ${y} L ${notchX} ${y - 6} L ${notchX + 3} ${y} M ${notchX - 3} ${y + height} L ${notchX} ${y + height + 6} L ${notchX + 3} ${y + height}`} />;
  })}</g>;
}

function toFootprint(sample: VoiceProjectionSample): Footprint {
  const spectralLow = Math.max(0, sample.spectralCenter - sample.spectralSpread / 2);
  const spectralHigh = Math.min(1, sample.spectralCenter + sample.spectralSpread / 2);
  const top = registerY(sample.highRegister);
  const bottom = registerY(sample.lowRegister);
  const height = Math.max(12, bottom - top + 8);
  return {
    sample,
    x: spectralX(spectralLow),
    y: (top + bottom) / 2 - height / 2,
    width: Math.max(20, spectralX(spectralHigh) - spectralX(spectralLow)),
    height,
  };
}

function footprintIntersections(footprints: Footprint[]) {
  const intersections: Array<{ id: string; x: number; y: number; width: number; height: number }> = [];
  const active = footprints.filter((footprint) => footprint.sample.active);
  for (let left = 0; left < active.length; left += 1) {
    for (let right = left + 1; right < active.length; right += 1) {
      const first = active[left]!;
      const second = active[right]!;
      const x = Math.max(first.x, second.x);
      const y = Math.max(first.y, second.y);
      const edgeX = Math.min(first.x + first.width, second.x + second.width);
      const edgeY = Math.min(first.y + first.height, second.y + second.height);
      if (edgeX > x && edgeY > y) intersections.push({ id: `${first.sample.voice}-${second.sample.voice}`, x, y, width: edgeX - x, height: edgeY - y });
    }
  }
  return intersections;
}

function spectralX(value: number): number {
  return LEFT + Math.max(0, Math.min(1, value)) * (RIGHT - LEFT);
}

function registerY(register: number): number {
  return BOTTOM - Math.max(0, Math.min(1, (register - 34) / 64)) * (BOTTOM - TOP);
}

function noteName(midi: number): string {
  const rounded = Math.round(midi);
  const noteNames = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  return `${noteNames[((rounded % 12) + 12) % 12]}${Math.floor(rounded / 12) - 1}`;
}

function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}
