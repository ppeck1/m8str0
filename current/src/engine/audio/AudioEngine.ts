// ============================================================================
// AUDIOENGINE.TS — Owns AudioContext, Web Audio graph
// Reacts to PatchJSON changes via structural hash diffing
// Supports per-port waveform analysers for multi-source WaveformOut nodes
// ============================================================================

import { AudioNodeFactory, type AudioNodeBundle } from './AudioNodeFactory';
import { Governor } from './Governor';
import { encodeWav16Stereo, mergeFloatChunks } from './wavEncoder';
import type { PatchJSON, Edge } from '../../types/patch';
import type { GovernorState } from '../../types/engine';

type TopologyChangeCallback = () => void;
type GovernorCallback = (state: GovernorState, flipped: string[]) => void;
type RMSCallback = (rms: number) => void;

export interface MasterRecordingOptions {
  bars: number;
  bpm: number;
  beatsPerBar: number;
  startAtTime?: number;
  tailSeconds?: number;
  fileStem?: string;
}

export interface MasterRecordingResult {
  blob: Blob;
  fileName: string;
  peak: number;
  clippedSamples: number;
  durationSeconds: number;
  sampleRate: number;
  bars: number;
  bpm: number;
}

function hashTopology(patch: PatchJSON): string {
  const keys = Object.keys(patch.nodes).sort();
  const edgeKeys = patch.edges.map((e) => `${e.from.nodeId}:${e.from.portId}->${e.to.nodeId}:${e.to.portId}`).sort();
  return JSON.stringify({ nodes: keys, edges: edgeKeys });
}

/** Ports on WaveformOut beyond the primary in_signal that get their own analyser */
const EXTRA_WAVE_PORTS = new Set(['in_signal_2', 'in_signal_3']);

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private factory: AudioNodeFactory | null = null;
  private governor: Governor;

  // Active audio node bundles: nodeId → bundle
  private bundles: Map<string, AudioNodeBundle> = new Map();

  // Per-port analysers for multi-source WaveformOut: `${nodeId}:${portId}` → analyser
  private waveformPortAnalysers: Map<string, AnalyserNode> = new Map();

  // Master output chain
  private masterGain: GainNode | null = null;
  private masterAnalyser: AnalyserNode | null = null;
  private activeRecording: { cancel: () => void } | null = null;

  // State tracking
  private lastTopologyHash = '';
  private rmsBuffer = new Float32Array(1024);
  private rafId = 0;

  // Callbacks to update stores
  onGovernorChange?: GovernorCallback;
  onRMSUpdate?: RMSCallback;
  onTopologyChange?: TopologyChangeCallback;

  constructor() {
    this.governor = new Governor();
    this.governor.onStateChange = (state, flipped) => {
      this.onGovernorChange?.(state, flipped);
    };
  }

  // ── Lifecycle ────────────────────────────────────────────────────────────

  async start(): Promise<void> {
    if (this.ctx && this.ctx.state === 'running') return;

    this.ctx = new AudioContext({ sampleRate: 44100, latencyHint: 'interactive' });
    this.factory = new AudioNodeFactory(this.ctx);

    // Master chain: masterGain → masterAnalyser → destination
    this.masterGain     = this.ctx.createGain();
    this.masterGain.gain.value = 0.8;
    this.masterAnalyser = this.ctx.createAnalyser();
    this.masterAnalyser.fftSize = 1024;
    this.masterGain.connect(this.masterAnalyser);
    this.masterAnalyser.connect(this.ctx.destination);

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    this.startMetricsLoop();
  }

  async stop(): Promise<void> {
    this.activeRecording?.cancel();
    this.stopMetricsLoop();
    this.disposeAll();
    if (this.ctx) {
      await this.ctx.close();
      this.ctx = null;
    }
    // A future AudioContext needs fresh node bundles even when the patch
    // topology itself has not changed.
    this.lastTopologyHash = '';
  }

  isRunning(): boolean {
    return this.ctx?.state === 'running';
  }

  getContext(): AudioContext | null { return this.ctx; }
  getMasterAnalyser(): AnalyserNode | null { return this.masterAnalyser; }
  /** Stable master input for composition voices rendered above the patch graph. */
  getCompositionDestination(): AudioNode | null { return this.masterGain; }
  isRecording(): boolean { return this.activeRecording !== null; }
  cancelMasterRecording(): void { this.activeRecording?.cancel(); }

  recordMasterLoop(options: MasterRecordingOptions): Promise<MasterRecordingResult> {
    if (!this.ctx || !this.masterGain) {
      return Promise.reject(new Error('Audio engine is not running'));
    }
    if (this.activeRecording) {
      return Promise.reject(new Error('A master recording is already in progress'));
    }

    const ctx = this.ctx;
    const masterGain = this.masterGain;
    const sampleRate = ctx.sampleRate;
    const bars = Math.max(1, Math.round(options.bars));
    const bpm = Math.max(20, options.bpm);
    const beatsPerBar = Math.max(1, Math.round(options.beatsPerBar));
    const tailSeconds = Math.max(0, options.tailSeconds ?? 0);
    const captureSeconds = bars * beatsPerBar * 60 / bpm + tailSeconds;
    const startAt = Math.max(ctx.currentTime, options.startAtTime ?? ctx.currentTime);
    const endAt = startAt + captureSeconds;
    const processor = ctx.createScriptProcessor(4096, 2, 2);
    const silentSink = ctx.createGain();
    silentSink.gain.value = 0;

    const leftChunks: Float32Array[] = [];
    const rightChunks: Float32Array[] = [];
    let frameCount = 0;
    let peak = 0;
    let clippedSamples = 0;
    let settled = false;

    return new Promise((resolve, reject) => {
      const cleanup = () => {
        processor.onaudioprocess = null;
        try { masterGain.disconnect(processor); } catch { /* ignore */ }
        try { processor.disconnect(); } catch { /* ignore */ }
        try { silentSink.disconnect(); } catch { /* ignore */ }
        this.activeRecording = null;
      };

      const finish = () => {
        if (settled) return;
        settled = true;
        cleanup();
        const left = mergeFloatChunks(leftChunks, frameCount);
        const right = mergeFloatChunks(rightChunks, frameCount);
        resolve({
          blob: encodeWav16Stereo(left, right, sampleRate),
          fileName: `${sanitizeFileStem(options.fileStem ?? 'm8str0_master')}_${bars}bars_${bpm}bpm.wav`,
          peak,
          clippedSamples,
          durationSeconds: frameCount / sampleRate,
          sampleRate,
          bars,
          bpm,
        });
      };

      processor.onaudioprocess = (event) => {
        const input = event.inputBuffer;
        const bufferStart = event.playbackTime;
        const bufferEnd = bufferStart + input.length / sampleRate;

        if (bufferEnd <= startAt) return;
        if (bufferStart >= endAt) {
          finish();
          return;
        }

        const startFrame = Math.max(0, Math.ceil((startAt - bufferStart) * sampleRate));
        const endFrame = Math.min(input.length, Math.floor((endAt - bufferStart) * sampleRate));
        const frames = Math.max(0, endFrame - startFrame);
        if (frames === 0) return;

        const inputLeft = input.getChannelData(0);
        const inputRight = input.numberOfChannels > 1 ? input.getChannelData(1) : inputLeft;
        const left = new Float32Array(frames);
        const right = new Float32Array(frames);

        for (let i = 0; i < frames; i++) {
          const l = inputLeft[startFrame + i] ?? 0;
          const r = inputRight[startFrame + i] ?? l;
          left[i] = l;
          right[i] = r;
          const absL = Math.abs(l);
          const absR = Math.abs(r);
          peak = Math.max(peak, absL, absR);
          if (absL >= 0.999) clippedSamples += 1;
          if (absR >= 0.999) clippedSamples += 1;
        }

        leftChunks.push(left);
        rightChunks.push(right);
        frameCount += frames;

        if (bufferEnd >= endAt) finish();
      };

      try {
        masterGain.connect(processor);
        processor.connect(silentSink);
        silentSink.connect(ctx.destination);
        this.activeRecording = {
          cancel: () => {
            if (settled) return;
            settled = true;
            cleanup();
            reject(new Error('Recording cancelled'));
          },
        };
      } catch (err) {
        cleanup();
        reject(err);
      }
    });
  }

  // ── Patch sync ────────────────────────────────────────────────────────────

  syncPatch(patch: PatchJSON): void {
    if (!this.ctx || !this.factory || !this.masterGain) return;

    const hash = hashTopology(patch);
    if (hash !== this.lastTopologyHash) {
      this.rebuildGraph(patch);
      this.lastTopologyHash = hash;
      this.onTopologyChange?.();
    } else {
      // Just update params — skip ports that have live CV edges
      for (const node of Object.values(patch.nodes)) {
        const bundle = this.bundles.get(node.id);
        if (!bundle) continue;
        const cvPorts = new Set(
          patch.edges
            .filter((e) => e.enabled && e.to.nodeId === node.id)
            .map((e) => e.to.portId)
        );
        this.factory.updateParams(bundle, node, cvPorts);
      }
    }

    this.applyEdgeGains(patch.edges);
  }

  // ── Graph rebuild ─────────────────────────────────────────────────────────

  private rebuildGraph(patch: PatchJSON): void {
    if (!this.ctx || !this.factory || !this.masterGain) return;

    // Dispose existing bundles + extra analysers
    this.disposeAll();

    // Create new bundles for all nodes the factory knows about
    for (const node of Object.values(patch.nodes)) {
      const bundle = this.factory.create(node);
      if (bundle) this.bundles.set(node.id, bundle);
    }

    // Wire edges
    for (const edge of patch.edges) {
      if (!edge.enabled) continue;
      this.wireEdge(edge, patch);
    }

    // Connect WaveformOut nodes to master output
    for (const node of Object.values(patch.nodes)) {
      if (node.type === 'WaveformOut') {
        const bundle = this.bundles.get(node.id);
        if (bundle?.analyser) {
          bundle.analyser.connect(this.masterGain);
        }
      }
    }
  }

  private wireEdge(edge: Edge, patch: PatchJSON): void {
    if (!this.ctx) return;
    const fromBundle = this.bundles.get(edge.from.nodeId);
    const toBundle   = this.bundles.get(edge.to.nodeId);
    if (!fromBundle || !toBundle) return;

    const fromNode = fromBundle.output;

    // ── Extra waveform inputs (in_signal_2, in_signal_3) ────────────────────
    // Only applies to WaveformOut nodes (identified by having an .analyser + no param for this port)
    const toNodeType = patch.nodes[edge.to.nodeId]?.type;
    if (toNodeType === 'WaveformOut' && EXTRA_WAVE_PORTS.has(edge.to.portId)) {
      const key = `${edge.to.nodeId}:${edge.to.portId}`;
      let portAnalyser = this.waveformPortAnalysers.get(key);
      if (!portAnalyser) {
        const waveNode = patch.nodes[edge.to.nodeId];
        portAnalyser = this.ctx.createAnalyser();
        portAnalyser.fftSize = parseInt((waveNode?.params.fftSize as string) || '2048', 10);
        portAnalyser.smoothingTimeConstant = (waveNode?.params.smoothing as number) ?? 0.8;
        portAnalyser.connect(this.masterGain!);
        this.waveformPortAnalysers.set(key, portAnalyser);
      }
      fromNode.connect(portAnalyser);
      return;
    }

    // ── Standard wiring ──────────────────────────────────────────────────────
    const toParam = toBundle.params[edge.to.portId];
    if (toParam) {
      // CV → AudioParam: insert a gain node for edge.gain scaling
      const scaler = this.ctx.createGain();
      scaler.gain.value = edge.gain * edge.polarity;
      fromNode.connect(scaler);
      scaler.connect(toParam);
    } else {
      const toInput = toBundle.input;
      if (toInput) {
        fromNode.connect(toInput);
      } else {
        fromNode.connect(toBundle.output);
      }
    }
  }

  private applyEdgeGains(edges: Edge[]): void {
    const flipped = new Set(this.governor.getFlippedEdgeIds());
    for (const edge of edges) {
      if (!edge.enabled) continue;
      const shouldFlip = flipped.has(edge.id);
      const polarity   = shouldFlip ? -1 : edge.polarity;
      void polarity;
    }
  }

  // ── Metrics loop ─────────────────────────────────────────────────────────

  private startMetricsLoop(): void {
    const loop = () => {
      this.rafId = requestAnimationFrame(loop);
      if (!this.masterAnalyser) return;

      this.masterAnalyser.getFloatTimeDomainData(this.rmsBuffer);
      let sum = 0;
      const len = Math.min(this.rmsBuffer.length, this.masterAnalyser.fftSize);
      for (let i = 0; i < len; i++) sum += this.rmsBuffer[i] * this.rmsBuffer[i];
      const rms = Math.sqrt(sum / len);

      this.onRMSUpdate?.(rms);

      const feedbackEdges: string[] = [];
      this.governor.update(rms, feedbackEdges, performance.now());
    };
    this.rafId = requestAnimationFrame(loop);
  }

  private stopMetricsLoop(): void {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = 0;
  }

  private disposeAll(): void {
    for (const bundle of this.bundles.values()) {
      try { bundle.dispose(); } catch { /* ignore */ }
    }
    this.bundles.clear();

    // Dispose extra per-port analysers
    for (const a of this.waveformPortAnalysers.values()) {
      try { a.disconnect(); } catch { /* ignore */ }
    }
    this.waveformPortAnalysers.clear();
  }

  // ── Public analyser accessors ─────────────────────────────────────────────

  /** Get the primary AnalyserNode for a WaveformOut node (in_signal). */
  getWaveformAnalyser(nodeId: string): AnalyserNode | null {
    const bundle = this.bundles.get(nodeId);
    return bundle?.analyser ?? null;
  }

  /**
   * Get the AnalyserNode for a specific port on a WaveformOut node.
   * For 'in_signal' → same as getWaveformAnalyser().
   * For 'in_signal_2', 'in_signal_3' → returns the per-port extra analyser.
   */
  getWaveformAnalyserForPort(nodeId: string, portId: string): AnalyserNode | null {
    if (portId === 'in_signal') return this.getWaveformAnalyser(nodeId);
    return this.waveformPortAnalysers.get(`${nodeId}:${portId}`) ?? null;
  }

  /**
   * Apply a CV value (from PortBus) to an AudioParam, offset from its base value.
   * Called each frame by VisualEngine after graph evaluation.
   */
  setCVParam(nodeId: string, portId: string, cvOffset: number): void {
    const { ctx } = this;
    if (!ctx) return;
    const bundle = this.bundles.get(nodeId);
    if (!bundle) return;
    const param = bundle.params[portId];
    if (!param) return;
    const base   = bundle.baseValues[portId] ?? 0;
    const target = base + cvOffset;
    const clamped = Math.max(param.minValue, Math.min(param.maxValue, target));
    param.setTargetAtTime(clamped, ctx.currentTime, 0.025);
  }

  /** Panic button — mute + reset governor */
  panic(): void {
    this.governor.panic();
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0, this.ctx?.currentTime ?? 0, 0.05);
      setTimeout(() => {
        if (this.masterGain) this.masterGain.gain.setTargetAtTime(0.8, (this.ctx?.currentTime ?? 0) + 0.1, 0.1);
      }, 500);
    }
  }
}

function sanitizeFileStem(value: string): string {
  return value.trim().replace(/[^a-z0-9_-]+/gi, '_').replace(/^_+|_+$/g, '').toLowerCase() || 'm8str0_master';
}

// Singleton
export const audioEngine = new AudioEngine();
