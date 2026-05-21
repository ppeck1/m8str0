// ============================================================================
// TRANSPORTBAR.TSX — Play/stop, BPM, loop position display
// ============================================================================

import { useEffect, useRef, useCallback } from 'react';
import { useTransportStore } from '../../store/transport.store';
import { usePatchStore } from '../../store/patch.store';
import { useEngineStore } from '../../store/engine.store';
import { audioEngine } from '../../engine/audio/AudioEngine';
import { loopClock } from '../../transport/LoopClock';
import { formatBeat, beatsToSeconds, formatSeconds } from '../../utils/timeUtils';
import type { TickEvent } from '../../types/transport';

export function TransportBar() {
  const isPlaying  = useTransportStore((s) => s.isPlaying);
  const setPlaying = useTransportStore((s) => s.setPlaying);
  const setCurrBeat = useTransportStore((s) => s.setCurrentBeat);
  const bpm        = useTransportStore((s) => s.bpm);
  const loopBeats  = useTransportStore((s) => s.loopBeats);
  const currentBeat = useTransportStore((s) => s.currentBeat);

  const transport  = usePatchStore((s) => s.patch.transport);
  const setTransport = usePatchStore((s) => s.setTransport);

  const govState   = useEngineStore((s) => s.governorState);
  const rms        = useEngineStore((s) => s.rmsLevel);

  const rafRef      = useRef<number>(0);
  // Stable ref to the clock listener — prevents accumulating duplicates on replay
  const tickListenerRef = useRef<((e: TickEvent) => void) | null>(null);

  // Sync transport values from patch
  useEffect(() => {
    useTransportStore.getState().syncFromPatch(transport.bpm, transport.loopBeats);
  }, [transport.bpm, transport.loopBeats]);

  // RAF loop to update beat position display
  useEffect(() => {
    const update = () => {
      if (loopClock.isPlaying) {
        setCurrBeat(loopClock.currentBeat, loopClock.currentTime);
      }
      rafRef.current = requestAnimationFrame(update);
    };
    rafRef.current = requestAnimationFrame(update);
    return () => cancelAnimationFrame(rafRef.current);
  }, [setCurrBeat]);

  const handlePlay = useCallback(async () => {
    if (isPlaying) return;

    await audioEngine.start();
    const ctx = audioEngine.getContext();
    if (ctx) loopClock.setContext(ctx);
    loopClock.bpm       = transport.bpm;
    loopClock.loopBeats = transport.loopBeats;
    loopClock.play(0);
    setPlaying(true);

    // Remove any previous listener before adding a new one (prevents accumulation)
    if (tickListenerRef.current) {
      loopClock.removeListener(tickListenerRef.current);
    }
    const listener = (_tick: TickEvent) => {
      const patch = usePatchStore.getState().patch;
      audioEngine.syncPatch(patch);
    };
    tickListenerRef.current = listener;
    loopClock.addListener(listener);
  }, [isPlaying, transport.bpm, transport.loopBeats, setPlaying]);

  const handleStop = useCallback(() => {
    loopClock.stop();

    // Remove the sync listener
    if (tickListenerRef.current) {
      loopClock.removeListener(tickListenerRef.current);
      tickListenerRef.current = null;
    }

    // Actually stop the AudioContext so oscillators go silent
    void audioEngine.stop();

    setPlaying(false);
    setCurrBeat(0, 0);
  }, [setPlaying, setCurrBeat]);

  const handleBPMChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const bpmVal = Math.max(20, Math.min(300, parseInt(e.target.value, 10) || 96));
    setTransport({ bpm: bpmVal });
    loopClock.bpm = bpmVal;
  };

  const handleLoopBeatsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const beats = Math.max(4, parseInt(e.target.value, 10) || 32);
    setTransport({ loopBeats: beats });
    loopClock.loopBeats = beats;
  };

  const loopDurSec = beatsToSeconds(loopBeats, bpm);
  const beatLabel  = formatBeat(currentBeat, transport.timeSignature);

  const govColor = govState === 'normal' ? 'var(--accent-2)' :
                   govState === 'contain' ? 'var(--warn)' : 'var(--critical)';

  return (
    <div
      style={{
        height:       48,
        background:   'var(--surface)',
        borderBottom: '1px solid var(--border)',
        display:      'flex',
        alignItems:   'center',
        gap:          16,
        padding:      '0 16px',
        flexShrink:   0,
        zIndex:       10,
      }}
    >
      {/* Logo */}
      <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent-1)', letterSpacing: '0.1em', marginRight: 8 }}>
        M8STR0
      </span>

      {/* Play / Stop */}
      <button
        onClick={isPlaying ? handleStop : handlePlay}
        style={{
          background:   isPlaying ? 'var(--critical)' : 'var(--accent-1)',
          border:       'none',
          borderRadius: 4,
          color:        '#fff',
          padding:      '5px 14px',
          fontSize:     13,
          fontWeight:   600,
          cursor:       'pointer',
          minWidth:     64,
        }}
      >
        {isPlaying ? '■ Stop' : '▶ Play'}
      </button>

      {/* Beat position */}
      <div style={{ fontFamily: 'monospace', fontSize: 16, fontWeight: 700, color: 'var(--text)', minWidth: 80, textAlign: 'center' }}>
        {beatLabel}
      </div>

      {/* BPM */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <label style={{ fontSize: 11, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>BPM</label>
        <input
          type="number"
          value={bpm}
          min={20}
          max={300}
          onChange={handleBPMChange}
          style={{
            width:        54,
            background:   'var(--surface-2)',
            border:       '1px solid var(--border)',
            borderRadius: 3,
            color:        'var(--text)',
            padding:      '3px 6px',
            fontSize:     13,
            fontWeight:   600,
            textAlign:    'center',
          }}
        />
      </div>

      {/* Loop length */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <label style={{ fontSize: 11, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Loop</label>
        <input
          type="number"
          value={loopBeats}
          min={4}
          max={transport.maxBeats}
          step={4}
          onChange={handleLoopBeatsChange}
          style={{
            width:        54,
            background:   'var(--surface-2)',
            border:       '1px solid var(--border)',
            borderRadius: 3,
            color:        'var(--text)',
            padding:      '3px 6px',
            fontSize:     12,
            textAlign:    'center',
          }}
        />
        <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>{formatSeconds(loopDurSec)}</span>
      </div>

      {/* Spacer */}
      <div style={{ flex: 1 }} />

      {/* RMS meter */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>RMS</span>
        <div style={{ width: 80, height: 6, background: 'var(--surface-2)', borderRadius: 3, overflow: 'hidden' }}>
          <div style={{ width: `${Math.min(rms * 100, 100)}%`, height: '100%', background: rms > 0.9 ? 'var(--critical)' : 'var(--accent-2)', transition: 'width 0.05s' }} />
        </div>
      </div>

      {/* Governor state */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
        <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: govColor }}>
          ● {govState}
        </span>
      </div>
    </div>
  );
}
