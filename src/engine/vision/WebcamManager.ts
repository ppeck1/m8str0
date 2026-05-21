// ============================================================================
// WEBCAMMANAGER.TS — Singleton managing webcam MediaStream lifecycle
//
// State machine: 'inactive' → 'requesting' → 'active' | 'denied'
// Exposes a live HTMLVideoElement for downstream GL sampling.
// ============================================================================

export type WebcamState = 'inactive' | 'requesting' | 'active' | 'denied' | 'error';

type StateListener = (state: WebcamState) => void;

class WebcamManager {
  private stream:    MediaStream | null = null;
  private _video:    HTMLVideoElement | null = null;
  private _state:    WebcamState = 'inactive';
  private listeners: Set<StateListener> = new Set();
  private _refCount  = 0;   // how many active WebcamIn nodes need the feed

  get state(): WebcamState { return this._state; }
  get video(): HTMLVideoElement | null { return this._video; }

  addListener(fn: StateListener): void    { this.listeners.add(fn); }
  removeListener(fn: StateListener): void { this.listeners.delete(fn); }

  private setState(s: WebcamState): void {
    this._state = s;
    this.listeners.forEach((fn) => fn(s));
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  /** Call when a WebcamIn node is instantiated / added to the active patch. */
  async acquire(deviceId = 'default'): Promise<void> {
    this._refCount++;
    if (this._state === 'active') return;   // already running
    if (this._state === 'requesting') return; // race — let the pending request resolve

    this.setState('requesting');
    try {
      const constraints: MediaStreamConstraints = {
        video: deviceId !== 'default' ? { deviceId: { exact: deviceId } } : true,
        audio: false,
      };
      this.stream = await navigator.mediaDevices.getUserMedia(constraints);

      const video = document.createElement('video');
      video.srcObject = this.stream;
      video.muted     = true;
      video.playsInline = true;
      await video.play();
      this._video = video;
      this.setState('active');
    } catch (err) {
      console.warn('WebcamManager: could not acquire camera —', err);
      this.setState(
        err instanceof DOMException && err.name === 'NotAllowedError' ? 'denied' : 'error'
      );
    }
  }

  /** Call when a WebcamIn node is removed or the patch stops. */
  release(): void {
    this._refCount = Math.max(0, this._refCount - 1);
    if (this._refCount > 0) return;  // other nodes still need the feed
    this._stop();
  }

  /** Force-stop regardless of ref count (e.g. transport stop). */
  forceStop(): void {
    this._refCount = 0;
    this._stop();
  }

  private _stop(): void {
    if (this._video) { this._video.pause(); this._video.srcObject = null; this._video = null; }
    if (this.stream) { this.stream.getTracks().forEach((t) => t.stop()); this.stream = null; }
    this.setState('inactive');
  }
}

export const webcamManager = new WebcamManager();
