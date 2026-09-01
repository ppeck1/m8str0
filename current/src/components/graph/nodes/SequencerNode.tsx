// ============================================================================
// SEQUENCERNODE.TSX — Visual step sequencer node for the patch graph
//
// Each cell shows the note name for that step; the playing step is lit up.
// Click any step to open the inline note picker (2-octave piano keyboard).
// ============================================================================

import { memo, useState, useEffect, useCallback, type MouseEvent } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { usePatchStore }      from '../../../store/patch.store';
import { useTransportStore }  from '../../../store/transport.store';
import {
  hzToMidi, midiToHz, hzToNoteName, midiToNoteName,
  BLACK_KEY_DEGREES, WHITE_KEY_DEGREES, degreeOctaveToMidi,
} from '../../../utils/noteUtils';
import type { NodeInstance } from '../../../types/patch';

// ── Port color map (same as BaseNode) ────────────────────────────────────────
const PORT_COLORS: Record<string, string> = {
  'control.scalar': '#4a9eff',
  'control.event':  '#ffd93d',
  'audio.signal':   '#ff8e53',
  'audio.param':    '#ffaa80',
};

// ── Helpers ───────────────────────────────────────────────────────────────────

const HEADER_COLOR = '#4a9eff';  // same as Sequencer node def
const NODE_W = 280;              // node width in px

function stepHz(data: NodeInstance, i: number): number {
  return (data.params[`step_${i}`] as number) ?? 0;
}

// ── Mini piano keyboard component ────────────────────────────────────────────

const WK = 16;   // white key width
const WH = 48;   // white key height
const BW = 10;   // black key width
const BH = 30;   // black key height

// Fractional x position (in white-key units) of each black key within an octave
const BLACK_KEY_FRACS = [
  { degree: 1,  xFrac: 0.72 }, // C#
  { degree: 3,  xFrac: 1.72 }, // D#
  { degree: 6,  xFrac: 3.72 }, // F#
  { degree: 8,  xFrac: 4.72 }, // G#
  { degree: 10, xFrac: 5.72 }, // A#
];

interface MiniPianoProps {
  selectedMidi: number;
  baseOctave:   number;
  octaveSpan:   number;
  onSelect:     (midi: number) => void;
}

const MiniPiano = memo(({ selectedMidi, baseOctave, octaveSpan, onSelect }: MiniPianoProps) => {
  const totalWhite = octaveSpan * 7;
  const totalW     = totalWhite * WK;

  return (
    <div
      className="nodrag"
      style={{ position: 'relative', width: totalW, height: WH, flexShrink: 0 }}
    >
      {/* White keys */}
      {Array.from({ length: octaveSpan }, (_, octOff) => {
        const oct = baseOctave + octOff;
        return WHITE_KEY_DEGREES.map((degree, ki) => {
          const midi      = degreeOctaveToMidi(degree, oct);
          const x         = (octOff * 7 + ki) * WK;
          const isSelected = midi === selectedMidi;
          return (
            <button
              key={midi}
              className="nodrag"
              title={midiToNoteName(midi)}
              onClick={() => onSelect(midi)}
              style={{
                position:     'absolute',
                left:         x,
                top:          0,
                width:        WK - 1,
                height:       WH,
                background:   isSelected ? HEADER_COLOR : '#e8e8e8',
                border:       `1px solid ${isSelected ? HEADER_COLOR : '#999'}`,
                borderRadius: '0 0 3px 3px',
                cursor:       'pointer',
                padding:      0,
                zIndex:       1,
                transition:   'background 0.08s',
              }}
            />
          );
        });
      })}

      {/* Black keys */}
      {Array.from({ length: octaveSpan }, (_, octOff) => {
        const oct = baseOctave + octOff;
        return BLACK_KEY_FRACS.map(({ degree, xFrac }) => {
          const midi       = degreeOctaveToMidi(degree, oct);
          const x          = (octOff * 7 + xFrac) * WK - BW / 2;
          const isSelected = midi === selectedMidi;
          return (
            <button
              key={midi}
              className="nodrag"
              title={midiToNoteName(midi)}
              onClick={() => onSelect(midi)}
              style={{
                position:     'absolute',
                left:         x,
                top:          0,
                width:        BW,
                height:       BH,
                background:   isSelected ? HEADER_COLOR : '#1a1a2a',
                border:       `1px solid ${isSelected ? HEADER_COLOR : '#000'}`,
                borderRadius: '0 0 2px 2px',
                cursor:       'pointer',
                padding:      0,
                zIndex:       2,
                transition:   'background 0.08s',
              }}
            />
          );
        });
      })}
    </div>
  );
});
MiniPiano.displayName = 'MiniPiano';

// ── Main SequencerNode ─────────────────────────────────────────────────────────

export const SequencerNode = memo(({ data: rawData, selected }: NodeProps) => {
  const data = rawData as unknown as NodeInstance;

  const setParam     = usePatchStore((s) => s.setParam);
  const collapseNode = usePatchStore((s) => s.collapseNode);
  const removeNode   = usePatchStore((s) => s.removeNode);
  const isPlaying    = useTransportStore((s) => s.isPlaying);

  const [editStep,   setEditStep]   = useState<number | null>(null);
  const [liveStep,   setLiveStep]   = useState(-1);
  const [baseOctave, setBaseOctave] = useState(3);  // piano shows oct 3–4 by default

  const numSteps = Math.max(1, Math.round((data.params.steps  as number) ?? 8));
  const length   = Math.min(Math.max(1, Math.round((data.params.length as number) ?? numSteps)), numSteps);
  const rate     = Math.max(0.01, (data.params.rate as number) ?? 2);
  const gateLength = Math.max(0.05, Math.min(0.95, (data.params.gateLength as number) ?? 0.72));
  const mode     = (data.params.mode as string) ?? 'forward';
  const collapsed = data.ui.collapsed;

  // ── Live step indicator ──────────────────────────────────────────────────
  useEffect(() => {
    if (!isPlaying) { setLiveStep(-1); return; }
    let rafId: number;
    const tick = () => {
      const beat = useTransportStore.getState().currentBeat;
      const step = Math.floor(beat * rate) % length;
      setLiveStep(step);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, rate, length]);

  // ── Handlers ─────────────────────────────────────────────────────────────
  const handleDelete = useCallback((e: MouseEvent) => {
    e.stopPropagation();
    removeNode(data.id);
  }, [removeNode, data.id]);

  const handleStepClick = useCallback((i: number) => {
    setEditStep((prev) => (prev === i ? null : i));
  }, []);

  const handleNoteSelect = useCallback((midi: number) => {
    if (editStep === null) return;
    setParam(data.id, `step_${editStep}`, midiToHz(midi));
  }, [editStep, data.id, setParam]);

  const handleRestToggle = useCallback(() => {
    if (editStep === null) return;
    const current = stepHz(data, editStep);
    setParam(data.id, `step_${editStep}`, current > 1 ? 0.001 : midiToHz(degreeOctaveToMidi(0, 4)));
  }, [editStep, data, setParam]);

  const handleNumStepsChange = useCallback((val: number) => {
    const clamped = Math.max(1, Math.min(32, val));
    setParam(data.id, 'steps', clamped);
    // Ensure length ≤ new steps
    if (length > clamped) setParam(data.id, 'length', clamped);
    // Close editor if editing a step that no longer exists
    if (editStep !== null && editStep >= clamped) setEditStep(null);
  }, [data.id, length, editStep, setParam]);

  // ── Derived piano state ───────────────────────────────────────────────────
  const editHz   = editStep !== null ? stepHz(data, editStep) : 0;
  const editMidi = hzToMidi(editHz);
  // Auto-focus the piano on the octave containing the selected note
  // When the edited note is outside the current piano view, auto-scroll octave
  const selectedOct = editMidi >= 0 ? Math.floor(editMidi / 12) - 1 : baseOctave;
  useEffect(() => {
    if (editMidi >= 0) {
      const clamped = Math.max(1, Math.min(selectedOct, 6));
      setBaseOctave(clamped);
    }
  // Keep note nudges inside the current keyboard view; recenter only when selecting a different step.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editStep]); // only re-center when the selected step changes, not on every note
  void selectedOct; // used inside useEffect above

  // ── Step grid layout: 8 per row ───────────────────────────────────────────
  const COLS = 8;
  const rows = Math.ceil(numSteps / COLS);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div
      className="m8-node"
      style={{
        width:        NODE_W,
        background:   'var(--surface)',
        border:       `1px solid ${selected ? HEADER_COLOR : 'var(--border)'}`,
        borderRadius: 6,
        boxShadow:    selected ? `0 0 0 2px ${HEADER_COLOR}44` : '0 2px 8px rgba(0,0,0,0.4)',
        overflow:     'hidden',
      }}
    >
      {/* Header */}
      <div style={{
        background:  HEADER_COLOR,
        padding:     '4px 6px 4px 8px',
        display:     'flex',
        alignItems:  'center',
        gap:         4,
        cursor:      'default',
        userSelect:  'none',
      }}>
        <button
          onClick={() => collapseNode(data.id, !collapsed)}
          style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.75)', cursor: 'pointer', padding: '0 3px', fontSize: 11 }}
          title={collapsed ? 'Expand' : 'Collapse'}
          className="nodrag"
        >
          {collapsed ? '▸' : '▾'}
        </button>
        <span style={{ fontSize: 12, fontWeight: 600, color: '#fff', flex: 1 }}>
          {data.label ?? 'Sequencer'}
        </span>
        {/* Rate badge */}
        {!collapsed && (
          <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.7)', fontFamily: 'monospace' }}>
            {rate}/bt · {numSteps}st · {mode.slice(0,3)}
          </span>
        )}
        <button
          onClick={handleDelete}
          className="nodrag"
          title="Remove node"
          style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.6)', cursor: 'pointer', padding: '0 3px', fontSize: 13 }}
          onMouseEnter={(e) => ((e.currentTarget as HTMLButtonElement).style.color = '#fff')}
          onMouseLeave={(e) => ((e.currentTarget as HTMLButtonElement).style.color = 'rgba(255,255,255,0.6)')}
        >×</button>
      </div>

      {!collapsed && (
        <>
          {/* Input ports */}
          <div style={{ padding: '4px 8px 0' }}>
            {[
              { id: 'in_clock', name: 'Clock', kind: 'control.event' },
              { id: 'in_reset', name: 'Reset', kind: 'control.event' },
            ].map((p) => (
              <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                <Handle
                  type="target"
                  position={Position.Left}
                  id={p.id}
                  style={{ background: PORT_COLORS[p.kind] ?? '#888', width: 10, height: 10, borderRadius: 2 }}
                />
                <span style={{ fontSize: 10, color: 'var(--text-dim)' }}>{p.name}</span>
              </div>
            ))}
          </div>

          {/* Step grid */}
          <div style={{ padding: '6px 8px 4px', borderTop: '1px solid var(--border)' }}>
            {Array.from({ length: rows }, (_, row) => (
              <div key={row} style={{ display: 'flex', gap: 2, marginBottom: 2 }}>
                {Array.from({ length: COLS }, (_, col) => {
                  const i   = row * COLS + col;
                  if (i >= numSteps) {
                    return <div key={i} style={{ width: 30, height: 22, flexShrink: 0 }} />;
                  }
                  const hz       = stepHz(data, i);
                  const label    = hzToNoteName(hz);
                  const isActive = i < length;
                  const isLive   = i === liveStep && isActive;
                  const isEdit   = i === editStep;
                  const isRest   = hz < 2;
                  const midi     = hzToMidi(hz);
                  const isBlack  = midi >= 0 && BLACK_KEY_DEGREES.has(midi % 12);

                  return (
                    <button
                      key={i}
                      className="nodrag"
                      onClick={() => handleStepClick(i)}
                      title={`Step ${i + 1}: ${label}`}
                      style={{
                        width:        30,
                        height:       22,
                        flexShrink:   0,
                        background:   isLive
                          ? HEADER_COLOR
                          : isEdit
                            ? `${HEADER_COLOR}55`
                            : isRest
                              ? 'var(--bg)'
                              : isActive
                                ? isBlack ? '#1a2240' : 'var(--surface-2)'
                                : 'var(--bg)',
                        border:       `1px solid ${isLive ? HEADER_COLOR : isEdit ? `${HEADER_COLOR}88` : 'var(--border)'}`,
                        borderRadius: 3,
                        color:        isLive ? '#fff' : isActive ? 'var(--text)' : 'var(--text-dim)',
                        fontSize:     isBlack && !isRest ? 8 : 9,
                        fontWeight:   isLive ? 700 : 400,
                        fontFamily:   'monospace',
                        cursor:       'pointer',
                        padding:      0,
                        textAlign:    'center',
                        boxShadow:    isLive ? `0 0 6px ${HEADER_COLOR}88` : 'none',
                        transition:   'background 0.06s, box-shadow 0.06s',
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Note picker (shown when a step is selected) */}
          {editStep !== null && (
            <div style={{
              padding:    '8px',
              borderTop:  '1px solid var(--border)',
              background: 'var(--surface-2)',
            }}>
              {/* Step info + rest toggle */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>
                  Step {editStep + 1}
                </span>
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', fontFamily: 'monospace', flex: 1, textAlign: 'center' }}>
                  {editHz > 1 ? `${hzToNoteName(editHz)} (${editHz.toFixed(1)} Hz)` : '— rest'}
                </span>
                <button
                  className="nodrag"
                  onClick={handleRestToggle}
                  title={editHz > 1 ? 'Set to rest' : 'Set note'}
                  style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 3, color: 'var(--text-dim)', fontSize: 10, cursor: 'pointer', padding: '1px 6px' }}
                >
                  {editHz > 1 ? '— rest' : '♩ note'}
                </button>
              </div>

              {/* Octave selector */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 6 }}>
                <button
                  className="nodrag"
                  onClick={() => setBaseOctave((o) => Math.max(0, o - 1))}
                  style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 3, color: 'var(--text)', fontSize: 12, cursor: 'pointer', padding: '1px 8px', lineHeight: 1 }}
                >◀</button>
                <span style={{ fontSize: 11, color: 'var(--text-dim)', width: 60, textAlign: 'center' }}>
                  Oct {baseOctave}–{baseOctave + 1}
                </span>
                <button
                  className="nodrag"
                  onClick={() => setBaseOctave((o) => Math.min(6, o + 1))}
                  style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 3, color: 'var(--text)', fontSize: 12, cursor: 'pointer', padding: '1px 8px', lineHeight: 1 }}
                >▶</button>
              </div>

              {/* Piano keyboard */}
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <MiniPiano
                  selectedMidi={editMidi >= 0 ? editMidi : -1}
                  baseOctave={baseOctave}
                  octaveSpan={2}
                  onSelect={handleNoteSelect}
                />
              </div>

              {/* Semitone nudge arrows */}
              <div style={{ display: 'flex', justifyContent: 'center', gap: 4, marginTop: 6 }}>
                <button
                  className="nodrag"
                  onClick={() => editMidi > 0 && handleNoteSelect(editMidi - 1)}
                  title="Down a semitone"
                  disabled={editMidi < 0}
                  style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 3, color: 'var(--text)', fontSize: 11, cursor: 'pointer', padding: '2px 10px' }}
                >↓ semi</button>
                <button
                  className="nodrag"
                  onClick={() => editMidi >= 0 && handleNoteSelect(editMidi + 1)}
                  title="Up a semitone"
                  disabled={editMidi < 0}
                  style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 3, color: 'var(--text)', fontSize: 11, cursor: 'pointer', padding: '2px 10px' }}
                >↑ semi</button>
                <button
                  className="nodrag"
                  onClick={() => editMidi >= 0 && handleNoteSelect(editMidi - 12)}
                  title="Down an octave"
                  disabled={editMidi < 12}
                  style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 3, color: 'var(--text)', fontSize: 11, cursor: 'pointer', padding: '2px 10px' }}
                >↓ oct</button>
                <button
                  className="nodrag"
                  onClick={() => editMidi >= 0 && handleNoteSelect(editMidi + 12)}
                  title="Up an octave"
                  disabled={editMidi > 115}
                  style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 3, color: 'var(--text)', fontSize: 11, cursor: 'pointer', padding: '2px 10px' }}
                >↑ oct</button>
              </div>
            </div>
          )}

          {/* Params row: Steps, Length, Rate, Gate, Mode */}
          <div style={{ padding: '6px 8px', borderTop: '1px solid var(--border)', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {/* Steps */}
            <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, color: 'var(--text-dim)' }}>
              Steps
              <input
                type="number"
                className="nodrag"
                value={numSteps}
                min={1}
                max={32}
                step={1}
                onChange={(e) => handleNumStepsChange(parseInt(e.target.value, 10) || 1)}
                style={{ width: 38, fontSize: 10, background: 'var(--bg)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: 3, padding: '1px 4px', textAlign: 'center' }}
              />
            </label>
            {/* Length (active steps) */}
            <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, color: 'var(--text-dim)' }}>
              Active
              <input
                type="number"
                className="nodrag"
                value={length}
                min={1}
                max={numSteps}
                step={1}
                onChange={(e) => setParam(data.id, 'length', Math.max(1, Math.min(numSteps, parseInt(e.target.value, 10) || 1)))}
                style={{ width: 38, fontSize: 10, background: 'var(--bg)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: 3, padding: '1px 4px', textAlign: 'center' }}
              />
            </label>
            {/* Rate */}
            <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, color: 'var(--text-dim)' }}>
              Rate
              <input
                type="number"
                className="nodrag"
                value={rate}
                min={0.25}
                max={16}
                step={0.25}
                onChange={(e) => setParam(data.id, 'rate', parseFloat(e.target.value) || 1)}
                style={{ width: 40, fontSize: 10, background: 'var(--bg)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: 3, padding: '1px 4px', textAlign: 'center' }}
              />
            </label>
            {/* Gate length */}
            <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, color: 'var(--text-dim)' }}>
              Gate
              <input
                type="number"
                className="nodrag"
                value={gateLength}
                min={0.05}
                max={0.95}
                step={0.05}
                onChange={(e) => setParam(data.id, 'gateLength', Math.max(0.05, Math.min(0.95, parseFloat(e.target.value) || 0.72)))}
                style={{ width: 40, fontSize: 10, background: 'var(--bg)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: 3, padding: '1px 4px', textAlign: 'center' }}
              />
            </label>
            {/* Mode */}
            <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, color: 'var(--text-dim)' }}>
              Mode
              <select
                className="nodrag"
                value={mode}
                onChange={(e) => setParam(data.id, 'mode', e.target.value)}
                style={{ fontSize: 10, background: 'var(--bg)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: 3, padding: '1px 3px' }}
              >
                <option value="forward">fwd</option>
                <option value="reverse">rev</option>
                <option value="pingpong">ping</option>
                <option value="random">rand</option>
              </select>
            </label>
          </div>

          {/* Output ports */}
          <div style={{ padding: '4px 8px 6px', borderTop: '1px solid var(--border)' }}>
            {[
              { id: 'out_value', name: 'CV Out', kind: 'control.scalar' },
              { id: 'out_gate',  name: 'Gate',   kind: 'control.event'  },
              { id: 'out_step',  name: 'Step #', kind: 'control.scalar' },
            ].map((p) => (
              <div key={p.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6, marginBottom: 2 }}>
                <span style={{ fontSize: 10, color: 'var(--text-dim)' }}>{p.name}</span>
                <Handle
                  type="source"
                  position={Position.Right}
                  id={p.id}
                  style={{ background: PORT_COLORS[p.kind] ?? '#888', width: 10, height: 10, borderRadius: 2 }}
                />
              </div>
            ))}
          </div>
        </>
      )}

      {/* Collapsed: tiny step preview strip + ports */}
      {collapsed && (
        <div style={{ padding: '4px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <Handle type="target" position={Position.Left} id="in_clock" style={{ background: PORT_COLORS['control.event']!, width: 8, height: 8, top: 'auto', position: 'relative', borderRadius: 2, margin: '2px 0' }} />
            <Handle type="target" position={Position.Left} id="in_reset" style={{ background: PORT_COLORS['control.event']!, width: 8, height: 8, top: 'auto', position: 'relative', borderRadius: 2, margin: '2px 0' }} />
          </div>
          {/* Mini strip of step colors */}
          <div style={{ display: 'flex', gap: 1, flex: 1, justifyContent: 'center', padding: '0 4px' }}>
            {Array.from({ length: Math.min(numSteps, 16) }, (_, i) => {
              const hz   = stepHz(data, i);
              const isLive = i === liveStep && i < length;
              return (
                <div key={i} style={{
                  width: 10, height: 10, borderRadius: 2,
                  background: isLive ? HEADER_COLOR : hz > 1 ? 'var(--surface-2)' : 'var(--bg)',
                  border: `1px solid ${isLive ? HEADER_COLOR : 'var(--border)'}`,
                }} />
              );
            })}
          </div>
          <div>
            <Handle type="source" position={Position.Right} id="out_value" style={{ background: PORT_COLORS['control.scalar']!, width: 8, height: 8, top: 'auto', position: 'relative', borderRadius: 2, margin: '2px 0' }} />
            <Handle type="source" position={Position.Right} id="out_gate"  style={{ background: PORT_COLORS['control.event']!,  width: 8, height: 8, top: 'auto', position: 'relative', borderRadius: 2, margin: '2px 0' }} />
            <Handle type="source" position={Position.Right} id="out_step"  style={{ background: PORT_COLORS['control.scalar']!, width: 8, height: 8, top: 'auto', position: 'relative', borderRadius: 2, margin: '2px 0' }} />
          </div>
        </div>
      )}
    </div>
  );
});

SequencerNode.displayName = 'SequencerNode';
