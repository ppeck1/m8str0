// ============================================================================
// FACEANALYSERENGINE.TS — Lazy MediaPipe FaceLandmarker wrapper
//
// Privacy: No biometric data leaves the browser.
// WASM is only fetched when this engine is first started (opt-in).
// Outputs are EMA-smoothed 0–1 scalars cached for GraphRuntime to read.
// ============================================================================

import type {
  FaceLandmarker    as FaceLandmarkerType,
  FaceLandmarkerResult,
} from '@mediapipe/tasks-vision';

export type FaceState = 'idle' | 'loading' | 'ready' | 'running' | 'error';

export interface BiometricOutputs {
  smile:      number;  // 0–1
  brow:       number;  // 0–1 (raised)
  gaze_x:     number;  // -1..1 (left → right)
  gaze_y:     number;  // -1..1 (up → down)
  proximity:  number;  // 0–1 (how large the face is in frame)
}

type FaceStateListener = (state: FaceState) => void;

const MEDIAPIPE_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';

// EMA smoothing coefficient — higher = smoother, more lag
const ALPHA = 0.15;

class FaceAnalyserEngine {
  private landmarker: FaceLandmarkerType | null = null;
  private _state: FaceState = 'idle';
  private listeners: Set<FaceStateListener> = new Set();
  private rafId = 0;
  private lastVideoTime = -1;

  // Public biometric cache — GraphRuntime reads these
  outputs: BiometricOutputs = {
    smile: 0, brow: 0, gaze_x: 0, gaze_y: 0, proximity: 0,
  };

  get state(): FaceState { return this._state; }

  addListener(fn: FaceStateListener): void    { this.listeners.add(fn); }
  removeListener(fn: FaceStateListener): void { this.listeners.delete(fn); }

  private setState(s: FaceState): void {
    this._state = s;
    this.listeners.forEach((fn) => fn(s));
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  /** Start: lazy-loads WASM if needed, then begins detection loop against `video`. */
  async start(video: HTMLVideoElement): Promise<void> {
    if (this._state === 'running') return;
    if (this._state === 'loading') return;

    if (!this.landmarker) {
      this.setState('loading');
      try {
        // Dynamic import — WASM only fetched here, never at app load
        const vision = await import('@mediapipe/tasks-vision');
        const { FaceLandmarker, FilesetResolver } = vision;

        const filesetResolver = await FilesetResolver.forVisionTasks(MEDIAPIPE_CDN);
        this.landmarker = await FaceLandmarker.createFromOptions(filesetResolver, {
          baseOptions: {
            modelAssetPath: `${MEDIAPIPE_CDN}/../face_landmarker.task`,
            delegate: 'GPU',
          },
          outputFaceBlendshapes: true,
          runningMode: 'VIDEO',
          numFaces: 1,
        });
        this.setState('ready');
      } catch (err) {
        console.error('FaceAnalyserEngine: failed to load MediaPipe —', err);
        this.setState('error');
        return;
      }
    }

    this.setState('running');
    this._runLoop(video);
  }

  stop(): void {
    if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = 0; }
    if (this._state === 'running') this.setState('ready');
    this.lastVideoTime = -1;
    // Reset outputs on stop
    this.outputs = { smile: 0, brow: 0, gaze_x: 0, gaze_y: 0, proximity: 0 };
  }

  dispose(): void {
    this.stop();
    if (this.landmarker) {
      try { this.landmarker.close(); } catch { /* ignore */ }
      this.landmarker = null;
    }
    this.setState('idle');
  }

  // ── Detection loop ─────────────────────────────────────────────────────────

  private _runLoop(video: HTMLVideoElement): void {
    const tick = () => {
      if (this._state !== 'running') return;
      this.rafId = requestAnimationFrame(tick);

      if (!this.landmarker || video.readyState < 2) return;

      const now = performance.now();
      if (video.currentTime === this.lastVideoTime) return;  // no new frame
      this.lastVideoTime = video.currentTime;

      try {
        const result: FaceLandmarkerResult = this.landmarker.detectForVideo(video, now);
        this._processResult(result, video);
      } catch {
        // Silently swallow per-frame errors (GPU context loss, etc.)
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private _processResult(result: FaceLandmarkerResult, video: HTMLVideoElement): void {
    if (!result.faceBlendshapes || result.faceBlendshapes.length === 0) {
      // No face detected — smoothly decay toward zero
      this._ema({ smile: 0, brow: 0, gaze_x: 0, gaze_y: 0, proximity: 0 }, 0.05);
      return;
    }

    const shapes = result.faceBlendshapes[0].categories;
    const get = (name: string): number =>
      shapes.find((c) => c.categoryName === name)?.score ?? 0;

    // ── Biometric extraction (ARKit blend shape names) ─────────────────────

    const smileL = get('mouthSmileLeft');
    const smileR = get('mouthSmileRight');
    const smile  = Math.min((smileL + smileR) / 2 * 2.0, 1.0); // amplify + clamp

    const browInner = get('browInnerUp');
    const browOutL  = get('browOuterUpLeft');
    const browOutR  = get('browOuterUpRight');
    const brow      = Math.min((browInner + browOutL + browOutR) / 3 * 2.5, 1.0);

    // Gaze (positive X = right, positive Y = up in the ARKit convention)
    const eyeLookOutL  = get('eyeLookOutLeft');
    const eyeLookInL   = get('eyeLookInLeft');
    const eyeLookInR   = get('eyeLookInRight');
    const eyeLookOutR  = get('eyeLookOutRight');
    const eyeLookUpL   = get('eyeLookUpLeft');
    const eyeLookUpR   = get('eyeLookUpRight');
    const eyeLookDnL   = get('eyeLookDownLeft');
    const eyeLookDnR   = get('eyeLookDownRight');

    const gaze_x = (eyeLookOutL - eyeLookInL + eyeLookInR - eyeLookOutR) / 2;
    const gaze_y = ((eyeLookUpL + eyeLookUpR) - (eyeLookDnL + eyeLookDnR)) / 2;

    // Proximity: infer from landmark bounding box width relative to canvas
    let proximity = 0;
    if (result.faceLandmarks && result.faceLandmarks.length > 0) {
      const lms = result.faceLandmarks[0];
      let minX = 1, maxX = 0;
      for (const lm of lms) {
        if (lm.x < minX) minX = lm.x;
        if (lm.x > maxX) maxX = lm.x;
      }
      const faceWidth = maxX - minX; // 0 (tiny) → ~0.5 (fills frame)
      proximity = Math.min(Math.max((faceWidth - 0.05) / 0.45, 0), 1);
    }
    void video; // video passed for future resolution normalization

    this._ema({ smile, brow, gaze_x, gaze_y, proximity }, ALPHA);
  }

  /** Exponential moving average toward target. */
  private _ema(target: BiometricOutputs, alpha: number): void {
    for (const key of Object.keys(this.outputs) as (keyof BiometricOutputs)[]) {
      this.outputs[key] += alpha * (target[key] - this.outputs[key]);
    }
  }
}

export const faceAnalyser = new FaceAnalyserEngine();
