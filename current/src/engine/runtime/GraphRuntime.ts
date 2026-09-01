// ============================================================================
// GRAPHRUNTIME.TS — Topological evaluation of the patch graph
// Pure function: evaluate(patch, portBus, time, dt) — no DOM, no Audio, no GL
// ============================================================================

import type { PatchJSON, NodeInstance } from '../../types/patch';
import { PortBus } from './PortBus';
import { evaluateEdge } from './EdgeEvaluator';
import { topologicalSort } from '../../utils/graphTraversal';
import { faceAnalyser } from '../../engine/vision/FaceAnalyserEngine';

// ── Node evaluators ───────────────────────────────────────────────────────────

function evalConstant(node: NodeInstance, _bus: PortBus): Record<string, number> {
  return { out_value: (node.params.value as number) ?? 0.5 };
}

function evalLFO(node: NodeInstance, time: number): Record<string, number> {
  const freq  = (node.params.frequency as number) ?? 1;
  const shape = (node.params.shape as string) ?? 'sine';
  const phase = (node.params.phase as number) ?? 0;
  const amp   = (node.params.amplitude as number) ?? 1;
  const off   = (node.params.offset as number) ?? 0;

  const t = time * freq + phase;
  let v: number;
  switch (shape) {
    case 'triangle': v = 1 - 2 * Math.abs(2 * (t - Math.floor(t + 0.5))); break;
    case 'square':   v = Math.sign(Math.sin(t * 2 * Math.PI)); break;
    case 'saw':      v = 2 * (t - Math.floor(t + 0.5)); break;
    default:         v = Math.sin(t * 2 * Math.PI); break; // sine
  }
  return { out_value: v * amp * 0.5 + off };
}

function evalClock(node: NodeInstance, time: number): Record<string, number> {
  const bpm   = (node.params.bpm as number) ?? 96;
  const beats = time * bpm / 60;
  const phase = beats % 1;
  const beatsPerBar = Math.max(1, Math.round((node.params.beatsPerBar as number) ?? 4));
  const beatPulse = phase < 0.08 ? 1 : 0;
  const barPulse = beatPulse && Math.floor(beats) % beatsPerBar === 0 ? 1 : 0;
  return { out_phase: phase, out_beat: beatPulse, out_bar: barPulse };
}

function evalMath(
  node: NodeInstance,
  bus:  PortBus,
  edges: PatchJSON['edges']
): Record<string, number> {
  const op = (node.params.operation as string) ?? 'multiply';
  const bParam = (node.params.operandB as number) ?? 1;

  // Get upstream values for in_a and in_b
  const a = getPortValue(node.id, 'in_a', bus, edges);
  const b = getPortValue(node.id, 'in_b', bus, edges) ?? bParam;

  let result: number;
  switch (op) {
    case 'add':      result = a + b; break;
    case 'subtract': result = a - b; break;
    case 'multiply': result = a * b; break;
    case 'divide':   result = b !== 0 ? a / b : 0; break;
    case 'min':      result = Math.min(a, b); break;
    case 'max':      result = Math.max(a, b); break;
    case 'pow':      result = Math.pow(a, b); break;
    case 'abs':      result = Math.abs(a); break;
    case 'clamp':    result = Math.max(0, Math.min(1, a)); break;
    default:         result = a;
  }
  return { out_result: result };
}

function evalSlew(
  node: NodeInstance,
  bus:  PortBus,
  edges: PatchJSON['edges'],
  dt: number
): Record<string, number> {
  const timeMs = (node.params.timeMs as number) ?? 100;
  const input  = getPortValue(node.id, 'in_value', bus, edges);
  const key    = `slew:${node.id}`;
  const alpha  = 1 - Math.exp(-dt * 1000 / Math.max(timeMs, 1));
  const prev   = (_slewNodeState.get(key) ?? input);
  const out    = prev + alpha * (input - prev);
  _slewNodeState.set(key, out);
  return { out_value: out };
}
const _slewNodeState = new Map<string, number>();

function evalSequencer(node: NodeInstance, time: number, bpm: number): Record<string, number> {
  const steps  = Math.max(1, Math.round((node.params.steps  as number) ?? 8));
  const length = Math.min(Math.max(1, Math.round((node.params.length as number) ?? steps)), steps);
  const rate   = Math.max(0.01, (node.params.rate as number) ?? 2);   // steps per beat
  const mode   = (node.params.mode as string) ?? 'forward';

  // Convert time to absolute step index
  const beatsElapsed = time * bpm / 60;
  const stepPosition = beatsElapsed * rate;
  const stepInt      = Math.floor(stepPosition);

  let step: number;
  switch (mode) {
    case 'reverse':
      step = (length - 1) - (stepInt % length);
      break;
    case 'pingpong': {
      const period = length <= 1 ? 1 : (length * 2 - 2);
      const pos    = stepInt % period;
      step = pos < length ? pos : period - pos;
      break;
    }
    case 'random': {
      // Deterministic hash — same step index always produces the same value
      const h = (stepInt * 1664525 + 1013904223) >>> 0;
      step = h % length;
      break;
    }
    default: // forward
      step = stepInt % length;
  }

  const val = (node.params[`step_${step}`] as number) ?? 0;
  const gateLength = Math.max(0.05, Math.min(0.95, (node.params.gateLength as number) ?? 0.72));
  const gate = val > 1 && stepPosition - stepInt < gateLength ? 1 : 0;
  return { out_value: val, out_gate: gate, out_step: step };
}

interface EnvelopeRuntimeState {
  value: number;
  stage: 'idle' | 'attack' | 'decay' | 'sustain' | 'release';
  previousGate: boolean;
}
const _envelopeNodeState = new Map<string, EnvelopeRuntimeState>();

function evalEnvelope(
  node: NodeInstance,
  bus: PortBus,
  edges: PatchJSON['edges'],
  dt: number,
): Record<string, number> {
  const attack = Math.max(0.001, (node.params.attack as number) ?? 0.01);
  const decay = Math.max(0.001, (node.params.decay as number) ?? 0.1);
  const sustain = Math.max(0, Math.min(1, (node.params.sustain as number) ?? 0.7));
  const release = Math.max(0.001, (node.params.release as number) ?? 0.3);
  const gate = getPortValue(node.id, 'in_gate', bus, edges) > 0.5
    || getPortValue(node.id, 'in_trigger', bus, edges) > 0.5;
  const state: EnvelopeRuntimeState = _envelopeNodeState.get(node.id)
    ?? { value: 0, stage: 'idle', previousGate: false };

  if (gate && !state.previousGate) state.stage = 'attack';
  if (!gate && state.previousGate) state.stage = 'release';

  if (state.stage === 'attack') {
    state.value = Math.min(1, state.value + dt / attack);
    if (state.value >= 0.999) state.stage = 'decay';
  } else if (state.stage === 'decay') {
    state.value = Math.max(sustain, state.value - dt * (1 - sustain) / decay);
    if (state.value <= sustain + 0.001) state.stage = 'sustain';
  } else if (state.stage === 'sustain') {
    state.value = sustain;
  } else if (state.stage === 'release') {
    state.value = Math.max(0, state.value - dt / release);
    if (state.value <= 0.001) state.stage = 'idle';
  } else {
    state.value = 0;
  }

  state.previousGate = gate;
  _envelopeNodeState.set(node.id, state);
  return { out_env: state.value, out_signal: state.value };
}

function evalFaceAnalyser(_node: NodeInstance): Record<string, number> {
  // Reads cached biometric values — updated each frame by FaceAnalyserEngine
  const { smile, brow, gaze_x, gaze_y, proximity } = faceAnalyser.outputs;
  return {
    out_smile:     smile,
    out_brow:      brow,
    out_gaze_x:    gaze_x,
    out_gaze_y:    gaze_y,
    out_proximity: proximity,
  };
}

// ── Helper: get the sum of all edge values arriving at a port ────────────────

function getPortValue(
  nodeId: string,
  portId: string,
  bus:    PortBus,
  edges:  PatchJSON['edges']
): number {
  // Find direct bus write (already evaluated upstream)
  if (bus.has(nodeId, portId)) return bus.readNumber(nodeId, portId, 0);

  // Find edges targeting this port and sum them
  let sum = 0;
  for (const e of edges) {
    if (e.to.nodeId === nodeId && e.to.portId === portId && e.enabled) {
      const srcVal = bus.readNumber(e.from.nodeId, e.from.portId, 0);
      sum += srcVal * e.gain * e.polarity;
    }
  }
  return sum;
}

// ── Main evaluate function ───────────────────────────────────────────────────

export function evaluateGraph(
  patch: PatchJSON,
  bus:   PortBus,
  time:  number,
  dt:    number
): void {
  // Topological sort — skip if cycle (shouldn't happen; validated on connect)
  let order: string[];
  try {
    order = topologicalSort(patch);
  } catch {
    return;
  }

  for (const nodeId of order) {
    const node = patch.nodes[nodeId];
    if (!node) continue;

    let outputs: Record<string, number> = {};

    switch (node.type) {
      case 'Constant':     outputs = evalConstant(node, bus); break;
      case 'LFO':          outputs = evalLFO(node, time); break;
      case 'Clock':        outputs = evalClock(node, time); break;
      case 'Math':         outputs = evalMath(node, bus, patch.edges); break;
      case 'Slew':         outputs = evalSlew(node, bus, patch.edges, dt); break;
      case 'FaceAnalyser': outputs = evalFaceAnalyser(node); break;
      case 'Sequencer':   outputs = evalSequencer(node, time, patch.transport.bpm); break;
      case 'Envelope':    outputs = evalEnvelope(node, bus, patch.edges, dt); break;
      // WebcamIn, audio, visual, meta nodes: no CV output to evaluate here
      default: continue;
    }

    // Apply edge slew/gain/polarity for each outgoing edge and write to bus
    for (const edge of patch.edges) {
      if (edge.from.nodeId !== nodeId || !edge.enabled) continue;
      const rawVal = outputs[edge.from.portId];
      if (rawVal === undefined) continue;
      const processed = evaluateEdge(edge, rawVal, dt);
      // Write the processed value to the target port
      bus.write(edge.to.nodeId, edge.to.portId, processed, 'control.scalar', time);
    }

    // Also write raw outputs directly to source ports (for reading by downstream evaluators)
    for (const [portId, val] of Object.entries(outputs)) {
      bus.write(nodeId, portId, val, 'control.scalar', time);
    }
  }
}
