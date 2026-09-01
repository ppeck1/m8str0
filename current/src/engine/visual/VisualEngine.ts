// ============================================================================
// VISUALENGINE.TS — Coordinates all renderers, owns the RAF loop
// Reads PortBus for CV values, reads AudioEngine for waveform data
// Phase 3+: manages webcam/face lifecycle + multi-source waveform + kaleidoscope webcam
// ============================================================================

import { ExpressionRenderer, type ExpressionParams } from './renderers/ExpressionRenderer';
import { WaveformRenderer, type WaveSource }          from './renderers/WaveformRenderer';
import { KaleidoscopeRenderer, type KaleidoscopeParams } from './renderers/KaleidoscopeRenderer';
import { CompositeRenderer, type CompositeParams }    from './renderers/CompositeRenderer';
import { portBus }             from '../runtime/PortBus';
import { evaluateGraph }       from '../runtime/GraphRuntime';
import { audioEngine }         from '../audio/AudioEngine';
import { webcamManager }       from '../vision/WebcamManager';
import { faceAnalyser }        from '../vision/FaceAnalyserEngine';
import { usePatchStore }       from '../../store/patch.store';
import { useEngineStore }      from '../../store/engine.store';
import { getNodeDefinition }   from '../../nodes/registry';
import { loopClock }           from '../../transport/LoopClock';
import type { PatchJSON }      from '../../types/patch';

export interface VisualCanvases {
  expression?:   HTMLCanvasElement | null;
  waveform?:     HTMLCanvasElement | null;
  kaleidoscope?: HTMLCanvasElement | null;
  composite?:    HTMLCanvasElement | null;
}

class VisualEngine {
  readonly expression   = new ExpressionRenderer();
  readonly waveform     = new WaveformRenderer();
  readonly kaleidoscope = new KaleidoscopeRenderer();
  readonly composite    = new CompositeRenderer();

  private rafId  = 0;
  private lastTs = 0;
  private canvases: VisualCanvases = {};

  // Vision state tracking
  private _hasWebcamNode = false;
  private _hasFaceNode   = false;

  // ── Canvas registration ───────────────────────────────────────────────────

  registerCanvas(type: keyof VisualCanvases, canvas: HTMLCanvasElement | null): void {
    if (!canvas) return;
    if (this.canvases[type] === canvas) return;
    this.canvases[type] = canvas;

    switch (type) {
      case 'expression':   this.expression.init(canvas);   break;
      case 'waveform':     this.waveform.init(canvas);     break;
      case 'kaleidoscope': this.kaleidoscope.init(canvas); break;
      case 'composite':    this.composite.init(canvas);    break;
    }
  }

  unregisterCanvas(type: keyof VisualCanvases): void {
    this.canvases[type] = null;
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  start(): void {
    if (this.rafId) return;
    this.lastTs = performance.now();
    const loop  = (ts: number) => {
      this.rafId = requestAnimationFrame(loop);
      const dt   = Math.min((ts - this.lastTs) / 1000, 0.1);
      this.lastTs = ts;
      this.frame(dt);
    };
    this.rafId = requestAnimationFrame(loop);

    webcamManager.addListener((s) => useEngineStore.getState().setWebcamState(s));
    faceAnalyser.addListener((s) => useEngineStore.getState().setFaceState(s));
  }

  stop(): void {
    if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = 0; }
    webcamManager.forceStop();
    faceAnalyser.stop();
    this._hasWebcamNode = false;
    this._hasFaceNode   = false;
  }

  // ── Per-frame evaluation ──────────────────────────────────────────────────

  private frame(dt: number): void {
    const patch    = usePatchStore.getState().patch;
    const audioCtx = audioEngine.getContext();
    const time     = loopClock.isPlaying
      ? loopClock.currentBeat * 60 / Math.max(patch.transport.bpm, 1)
      : audioCtx?.currentTime ?? performance.now() / 1000;

    // 1. Evaluate control graph → writes CV values to portBus
    portBus.clear();
    evaluateGraph(patch, portBus, time, dt);

    // 2. Feed portBus CV values into AudioParams
    this.syncCVToAudio(patch);

    // 3. Manage vision subsystems
    this.syncVision(patch);

    // 4. Read overall energy from engine store
    const rms = useEngineStore.getState().rmsLevel;

    const nodes = Object.values(patch.nodes);

    // ── Expression — curl-noise Gaussian field ────────────────────────────────
    const exprNode = nodes.find((n) => n.type === 'ExpressionOut');
    if (this.canvases.expression) {
      const exprParams: ExpressionParams = {
        energy:    portBus.readNumber(exprNode?.id ?? '', 'in_energy',    rms),
        speed:     portBus.readNumber(exprNode?.id ?? '', 'in_speed',     (exprNode?.params.speed      as number) ?? 0.5),
        color:     portBus.readNumber(exprNode?.id ?? '', 'in_color',     (exprNode?.params.color      as number) ?? 0.6),
        density:   portBus.readNumber(exprNode?.id ?? '', 'in_density',   (exprNode?.params.complexity as number) ?? 0.5),
        coherence: portBus.readNumber(exprNode?.id ?? '', 'in_coherence', (exprNode?.params.coherence  as number) ?? 0.7),
        decay:     (exprNode?.params.decay as number) ?? 0.97,
      };
      this.expression.render(exprParams);
    }

    // ── Waveform — multi-source overlay ──────────────────────────────────────
    if (this.canvases.waveform) {
      const waveNode = nodes.find((n) => n.type === 'WaveformOut');
      const sources: WaveSource[] = [];

      if (waveNode) {
        // Primary in_signal
        const a1 = audioEngine.getWaveformAnalyser(waveNode.id);
        sources.push({ analyser: a1, color: (waveNode.params.color_1 as string) || '#7c5cbf' });

        // Secondary in_signal_2
        const a2 = audioEngine.getWaveformAnalyserForPort(waveNode.id, 'in_signal_2');
        if (a2) sources.push({ analyser: a2, color: (waveNode.params.color_2 as string) || '#f59e0b' });

        // Tertiary in_signal_3
        const a3 = audioEngine.getWaveformAnalyserForPort(waveNode.id, 'in_signal_3');
        if (a3) sources.push({ analyser: a3, color: (waveNode.params.color_3 as string) || '#22c55e' });
      } else {
        // Fallback: master analyser with patch palette colour
        sources.push({
          analyser: audioEngine.getMasterAnalyser(),
          color:    patch.palettes?.['waveform']?.colorA ?? '#7c5cbf',
        });
      }

      const lineWidth = (waveNode?.params.lineWidth as number) ?? 2;
      const gain      = (waveNode?.params.gain      as number) ?? 1;
      this.waveform.renderMultiple(sources, lineWidth, gain);
    }

    // ── Kaleidoscope — curl-noise + optional webcam mirror ────────────────────
    const kaleido = nodes.find((n) => n.type === 'KaleidoscopeOut');
    if (this.canvases.kaleidoscope) {
      const kParams: KaleidoscopeParams = {
        slices:      portBus.readNumber(kaleido?.id ?? '', 'in_slices',       (kaleido?.params.slices      as number) ?? 6),
        rotation:    portBus.readNumber(kaleido?.id ?? '', 'in_rotation',     (kaleido?.params.rotation    as number) ?? 0),
        zoom:        portBus.readNumber(kaleido?.id ?? '', 'in_zoom',         (kaleido?.params.zoom        as number) ?? 1),
        energy:      portBus.readNumber(kaleido?.id ?? '', 'in_energy',       (kaleido?.params.energy      as number) ?? 0.4),
        speed:       portBus.readNumber(kaleido?.id ?? '', 'in_speed',        (kaleido?.params.speed       as number) ?? 0.5),
        color:       portBus.readNumber(kaleido?.id ?? '', 'in_color',        (kaleido?.params.color       as number) ?? 0.65),
        density:     (kaleido?.params.density    as number) ?? 0.5,
        coherence:   (kaleido?.params.coherence  as number) ?? 0.7,
        decay:       (kaleido?.params.decay      as number) ?? 0.97,
        webcamBlend: portBus.readNumber(kaleido?.id ?? '', 'in_webcam_blend', (kaleido?.params.webcamBlend as number) ?? 0),
        video:       webcamManager.state === 'active' ? webcamManager.video : null,
      };
      this.kaleidoscope.render(null, kParams);
    }

    // ── Composite — particle waveform oscilloscope ────────────────────────────
    const compNode = nodes.find((n) => n.type === 'CompositeOut');
    if (this.canvases.composite) {
      // Use the primary waveform analyser for particles
      const waveNode = nodes.find((n) => n.type === 'WaveformOut');
      const analyser = waveNode
        ? audioEngine.getWaveformAnalyser(waveNode.id)
        : audioEngine.getMasterAnalyser();

      const cParams: CompositeParams = {
        energy:       portBus.readNumber(compNode?.id ?? '', 'in_energy',       (compNode?.params.energy       as number) ?? rms),
        color:        portBus.readNumber(compNode?.id ?? '', 'in_color',        (compNode?.params.color        as number) ?? 0.3),
        decay:        portBus.readNumber(compNode?.id ?? '', 'in_decay',        (compNode?.params.decay        as number) ?? 0.88),
        particleSize: (compNode?.params.particleSize as number) ?? 0.5,
        webcamBlend:  portBus.readNumber(compNode?.id ?? '', 'in_webcam_blend', (compNode?.params.webcamBlend  as number) ?? 0),
        analyser,
        video: webcamManager.state === 'active' ? webcamManager.video : null,
      };
      this.composite.render(cParams);
    }
  }

  // ── Vision lifecycle management ───────────────────────────────────────────

  private syncVision(patch: PatchJSON): void {
    const nodes = Object.values(patch.nodes);
    const hasWebcam = nodes.some((n) => n.type === 'WebcamIn');
    const hasFace   = nodes.some((n) => n.type === 'FaceAnalyser');

    if (hasWebcam && !this._hasWebcamNode) {
      const webcamNode = nodes.find((n) => n.type === 'WebcamIn');
      void webcamManager.acquire((webcamNode?.params.deviceId as string) ?? 'default');
    } else if (!hasWebcam && this._hasWebcamNode) {
      webcamManager.release();
      faceAnalyser.stop();
    }
    this._hasWebcamNode = hasWebcam;

    if (hasFace && !this._hasFaceNode && webcamManager.state === 'active' && webcamManager.video) {
      void faceAnalyser.start(webcamManager.video);
    } else if (!hasFace && this._hasFaceNode) {
      faceAnalyser.stop();
    }
    this._hasFaceNode = hasFace;
  }

  /**
   * For every enabled edge targeting an audio.param port,
   * read the CV value from the portBus and push it into the AudioEngine.
   */
  private syncCVToAudio(patch: PatchJSON): void {
    for (const edge of patch.edges) {
      if (!edge.enabled) continue;
      const toNode = patch.nodes[edge.to.nodeId];
      if (!toNode) continue;
      const toDef = getNodeDefinition(toNode.type);
      if (!toDef) continue;
      const toPort = toDef.inputs.find((p) => p.id === edge.to.portId);
      if (!toPort || toPort.kind !== 'audio.param') continue;

      const cvValue = portBus.readNumber(edge.to.nodeId, edge.to.portId, 0);
      audioEngine.setCVParam(edge.to.nodeId, edge.to.portId, cvValue);
    }
  }
}

export const visualEngine = new VisualEngine();
