import { audioEngine } from '../engine/audio/AudioEngine';
import type { CompositionPlan, CompositionVoice, ScoreEvent } from '../types/composition';

export interface CompositionPlaybackState {
  isPlaying: boolean;
  currentBeat: number;
  durationBeats: number;
}

type PlaybackListener = (state: CompositionPlaybackState) => void;

interface VoiceProfile {
  wave: OscillatorType;
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  level: number;
  filterMin: number;
  filterMax: number;
}

const PROFILES: Record<CompositionVoice, VoiceProfile> = {
  melody: { wave: 'triangle', attack: 0.018, decay: 0.09, sustain: 0.7, release: 0.16, level: 0.24, filterMin: 900, filterMax: 6200 },
  bass:   { wave: 'sawtooth', attack: 0.025, decay: 0.15, sustain: 0.62, release: 0.2, level: 0.18, filterMin: 180, filterMax: 1500 },
  pad:    { wave: 'triangle', attack: 0.35, decay: 0.3, sustain: 0.58, release: 0.65, level: 0.09, filterMin: 500, filterMax: 3800 },
  pulse:  { wave: 'sine', attack: 0.003, decay: 0.04, sustain: 0.06, release: 0.05, level: 0.11, filterMin: 2600, filterMax: 9000 },
};

class CompositionPlayer {
  private plan: CompositionPlan | null = null;
  private startContextTime = 0;
  private startBeat = 0;
  private activeSources = new Set<OscillatorNode>();
  private activeNodes = new Set<AudioNode>();
  private listeners = new Set<PlaybackListener>();
  private rafId = 0;
  private _state: CompositionPlaybackState = { isPlaying: false, currentBeat: 0, durationBeats: 0 };

  get state(): CompositionPlaybackState { return this._state; }
  get scheduledStartTime(): number { return this.startContextTime; }

  addListener(listener: PlaybackListener): void {
    this.listeners.add(listener);
    listener(this._state);
  }

  removeListener(listener: PlaybackListener): void {
    this.listeners.delete(listener);
  }

  async play(plan: CompositionPlan, fromBeat = 0): Promise<void> {
    this.stop();

    // A fresh graph prevents an already-running patch oscillator from sounding
    // under the composition. The composition still renders through M8str0's
    // master gain, analyser, metrics, and recording chain.
    await audioEngine.stop();
    await audioEngine.start();
    const ctx = audioEngine.getContext();
    const destination = audioEngine.getCompositionDestination();
    if (!ctx || !destination) throw new Error('Audio engine did not provide a composition destination.');

    this.plan = plan;
    this.startBeat = Math.max(0, Math.min(fromBeat, Math.max(0, plan.durationBeats - 0.01)));
    // The small look-ahead leaves enough time for all voices—and an optional
    // real-time master recorder—to be connected before the first note.
    this.startContextTime = ctx.currentTime + 0.12;
    const secondsPerBeat = 60 / plan.spec.bpm;

    for (const event of plan.events) {
      if (event.startBeat + event.durationBeats <= this.startBeat) continue;
      this.scheduleEvent(ctx, destination, event, secondsPerBeat);
    }

    this.setState({ isPlaying: true, currentBeat: this.startBeat, durationBeats: plan.durationBeats });
    this.startProgressLoop();
  }

  stop(): void {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = 0;
    for (const source of this.activeSources) {
      try { source.stop(); } catch { /* source may already have ended */ }
      try { source.disconnect(); } catch { /* already disconnected */ }
    }
    for (const node of this.activeNodes) {
      try { node.disconnect(); } catch { /* already disconnected */ }
    }
    this.activeSources.clear();
    this.activeNodes.clear();
    this.setState({ ...this._state, isPlaying: false });
  }

  private scheduleEvent(
    ctx: AudioContext,
    destination: AudioNode,
    event: ScoreEvent,
    secondsPerBeat: number,
  ): void {
    const profile = PROFILES[event.voice];
    const audibleStartBeat = Math.max(event.startBeat, this.startBeat);
    const offsetBeats = audibleStartBeat - this.startBeat;
    const durationBeats = event.startBeat + event.durationBeats - audibleStartBeat;
    const startsAt = this.startContextTime + offsetBeats * secondsPerBeat;
    const duration = Math.max(0.035, durationBeats * secondsPerBeat);
    const endsAt = startsAt + duration;

    for (let noteIndex = 0; noteIndex < event.midiNotes.length; noteIndex++) {
      const midi = event.midiNotes[noteIndex]!;
      const oscillator = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const envelope = ctx.createGain();
      const voiceLevel = profile.level * event.velocity / Math.sqrt(Math.max(1, event.midiNotes.length));
      const attackEnds = Math.min(endsAt, startsAt + profile.attack);
      const decayEnds = Math.min(endsAt, attackEnds + profile.decay);
      const releaseStarts = Math.max(decayEnds, endsAt - profile.release);

      oscillator.type = profile.wave;
      oscillator.frequency.setValueAtTime(midiToHz(midi), startsAt);
      if (event.voice === 'pad') oscillator.detune.setValueAtTime((noteIndex - 1) * 4, startsAt);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(
        profile.filterMin + (profile.filterMax - profile.filterMin) * event.brightness,
        startsAt,
      );
      filter.Q.setValueAtTime(event.voice === 'pulse' ? 2.4 : 0.8, startsAt);

      envelope.gain.setValueAtTime(0.0001, startsAt);
      envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, voiceLevel), attackEnds);
      envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, voiceLevel * profile.sustain), decayEnds);
      envelope.gain.setValueAtTime(Math.max(0.0002, voiceLevel * profile.sustain), releaseStarts);
      envelope.gain.exponentialRampToValueAtTime(0.0001, endsAt);

      oscillator.connect(filter);
      filter.connect(envelope);
      envelope.connect(destination);
      oscillator.start(startsAt);
      oscillator.stop(endsAt + 0.02);
      oscillator.addEventListener('ended', () => {
        this.activeSources.delete(oscillator);
        this.activeNodes.delete(filter);
        this.activeNodes.delete(envelope);
        try { oscillator.disconnect(); filter.disconnect(); envelope.disconnect(); } catch { /* disposed */ }
      }, { once: true });

      this.activeSources.add(oscillator);
      this.activeNodes.add(filter);
      this.activeNodes.add(envelope);
    }
  }

  private startProgressLoop(): void {
    const update = () => {
      if (!this.plan || !this._state.isPlaying) return;
      const ctx = audioEngine.getContext();
      if (!ctx) { this.stop(); return; }
      const elapsedSeconds = Math.max(0, ctx.currentTime - this.startContextTime);
      const beat = this.startBeat + elapsedSeconds * this.plan.spec.bpm / 60;
      if (beat >= this.plan.durationBeats) {
        this.setState({ isPlaying: false, currentBeat: this.plan.durationBeats, durationBeats: this.plan.durationBeats });
        this.rafId = 0;
        return;
      }
      this.setState({ isPlaying: true, currentBeat: beat, durationBeats: this.plan.durationBeats });
      this.rafId = requestAnimationFrame(update);
    };
    this.rafId = requestAnimationFrame(update);
  }

  private setState(state: CompositionPlaybackState): void {
    this._state = state;
    for (const listener of this.listeners) listener(state);
  }
}

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export const compositionPlayer = new CompositionPlayer();
