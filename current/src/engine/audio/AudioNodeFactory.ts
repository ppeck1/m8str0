// ============================================================================
// AUDIONODEFACTORY.TS — Creates Web Audio nodes from NodeInstance
// ============================================================================

import type { NodeInstance } from '../../types/patch';
import { buildImpulseResponse } from './reverbIR';

export interface AudioNodeBundle {
  input:      AudioNode | null;
  output:     AudioNode;
  params:     Record<string, AudioParam>;  // portId → AudioParam
  baseValues: Record<string, number>;      // portId → param's current base value (for CV offset)
  analyser?:  AnalyserNode;
  dispose:    () => void;
}

export class AudioNodeFactory {
  private ctx: AudioContext;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
  }

  create(node: NodeInstance): AudioNodeBundle | null {
    switch (node.type) {
      case 'Oscillator': return this.makeOscillator(node);
      case 'Gain':       return this.makeGain(node);
      case 'Filter':     return this.makeFilter(node);
      case 'Reverb':     return this.makeReverb(node);
      case 'Delay':      return this.makeDelay(node);
      case 'WaveformOut':return this.makeWaveformOut(node);
      case 'MicIn':      return this.makeMicIn(node);
      default:           return null;
    }
  }

  // ── Node builders ────────────────────────────────────────────────────────

  private makeOscillator(node: NodeInstance): AudioNodeBundle {
    const osc = this.ctx.createOscillator();
    osc.type      = (node.params.shape as OscillatorType) || 'sine';
    osc.frequency.value = (node.params.frequency as number) || 440;
    osc.detune.value    = (node.params.detune as number) || 0;
    osc.start();

    const freq   = (node.params.frequency as number) || 440;
    const detune = (node.params.detune as number) || 0;
    return {
      input:      null,
      output:     osc,
      params:     { in_freq: osc.frequency, in_detune: osc.detune },
      baseValues: { in_freq: freq, in_detune: detune },
      dispose: () => { try { osc.stop(); } catch { /* already stopped */ } osc.disconnect(); },
    };
  }

  private makeGain(node: NodeInstance): AudioNodeBundle {
    const g = this.ctx.createGain();
    const gainVal = (node.params.gain as number) ?? 0.5;
    g.gain.value = gainVal;
    return {
      input:      g,
      output:     g,
      params:     { in_gain: g.gain },
      baseValues: { in_gain: gainVal },
      dispose:    () => g.disconnect(),
    };
  }

  private makeFilter(node: NodeInstance): AudioNodeBundle {
    const f = this.ctx.createBiquadFilter();
    f.type            = (node.params.filterType as BiquadFilterType) || 'lowpass';
    const freq        = (node.params.frequency as number) || 1000;
    const q           = (node.params.Q as number) || 1;
    f.frequency.value = freq;
    f.Q.value         = q;
    return {
      input:      f,
      output:     f,
      params:     { in_cutoff: f.frequency, in_q: f.Q },
      baseValues: { in_cutoff: freq, in_q: q },
      dispose:    () => f.disconnect(),
    };
  }

  private makeReverb(node: NodeInstance): AudioNodeBundle {
    const conv    = this.ctx.createConvolver();
    const dryGain = this.ctx.createGain();
    const wetGain = this.ctx.createGain();
    const out     = this.ctx.createGain();

    const mix          = (node.params.mix as number) ?? 0.3;
    const decay        = (node.params.decay as number) ?? 2.0;
    dryGain.gain.value = 1 - mix;
    wetGain.gain.value = mix;
    conv.buffer        = buildImpulseResponse(this.ctx, decay, 0.5);
    dryGain.connect(out);
    conv.connect(wetGain);
    wetGain.connect(out);

    return {
      input:      dryGain,
      output:     out,
      params:     { in_mix: wetGain.gain },
      baseValues: { in_mix: mix },
      dispose:    () => { dryGain.disconnect(); wetGain.disconnect(); conv.disconnect(); out.disconnect(); },
    };
  }

  private makeDelay(node: NodeInstance): AudioNodeBundle {
    const del     = this.ctx.createDelay(2.0);
    const fb      = this.ctx.createGain();
    const dryGain = this.ctx.createGain();
    const wetGain = this.ctx.createGain();
    const out     = this.ctx.createGain();

    const time     = (node.params.time as number) ?? 0.25;
    const feedback = (node.params.feedback as number) ?? 0.3;
    const mix      = (node.params.mix as number) ?? 0.3;
    del.delayTime.value = time;
    fb.gain.value       = feedback;
    dryGain.gain.value  = 1 - mix;
    wetGain.gain.value  = mix;
    del.connect(fb); fb.connect(del);
    del.connect(wetGain); wetGain.connect(out); dryGain.connect(out);

    return {
      input:      dryGain,
      output:     out,
      params:     { in_time: del.delayTime, in_feedback: fb.gain },
      baseValues: { in_time: time, in_feedback: feedback },
      dispose:    () => { del.disconnect(); fb.disconnect(); dryGain.disconnect(); wetGain.disconnect(); out.disconnect(); },
    };
  }

  private makeWaveformOut(node: NodeInstance): AudioNodeBundle {
    const analyser = this.ctx.createAnalyser();
    analyser.fftSize               = parseInt((node.params.fftSize as string) || '2048', 10);
    analyser.smoothingTimeConstant = (node.params.smoothing as number) ?? 0.8;
    return {
      input:      analyser,
      output:     analyser,
      analyser,
      params:     {},
      baseValues: {},
      dispose:    () => analyser.disconnect(),
    };
  }

  private makeMicIn(_node: NodeInstance): AudioNodeBundle {
    const gain = this.ctx.createGain();
    gain.gain.value = 1.0;
    return {
      input:      gain,
      output:     gain,
      params:     {},
      baseValues: {},
      dispose:    () => gain.disconnect(),
    };
  }

  /**
   * Update AudioParams from patch when topology hasn't changed.
   * `cvPorts` is the set of portIds that have live CV edges — those are skipped
   * to avoid fighting with the setCVParam RAF loop.
   */
  updateParams(bundle: AudioNodeBundle, node: NodeInstance, cvPorts: Set<string> = new Set()): void {
    const ramp = 0.02; // 20ms ramp to avoid clicks
    const t    = this.ctx.currentTime;

    switch (node.type) {
      case 'Oscillator':
        if (!cvPorts.has('in_freq')   && bundle.params.in_freq)
          bundle.params.in_freq.linearRampToValueAtTime((node.params.frequency as number) || 440, t + ramp);
        if (!cvPorts.has('in_detune') && bundle.params.in_detune)
          bundle.params.in_detune.linearRampToValueAtTime((node.params.detune as number) || 0, t + ramp);
        break;
      case 'Gain':
        if (!cvPorts.has('in_gain') && bundle.params.in_gain)
          bundle.params.in_gain.linearRampToValueAtTime((node.params.gain as number) ?? 0.5, t + ramp);
        break;
      case 'Filter':
        if (!cvPorts.has('in_cutoff') && bundle.params.in_cutoff)
          bundle.params.in_cutoff.linearRampToValueAtTime((node.params.frequency as number) || 1000, t + ramp);
        if (!cvPorts.has('in_q')      && bundle.params.in_q)
          bundle.params.in_q.linearRampToValueAtTime((node.params.Q as number) || 1, t + ramp);
        break;
    }
  }
}
