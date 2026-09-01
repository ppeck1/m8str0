// ============================================================================
// TRANSPORTBAR.TSX — Play/stop, BPM, loop position display
// ============================================================================

import { useEffect, useRef, useCallback, useState } from 'react';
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
  const patchName  = usePatchStore((s) => s.patch.name);
  const setTransport = usePatchStore((s) => s.setTransport);

  const govState   = useEngineStore((s) => s.governorState);
  const rms        = useEngineStore((s) => s.rmsLevel);

  const rafRef      = useRef<number>(0);
  // Stable ref to the clock listener — prevents accumulating duplicates on replay
  const tickListenerRef = useRef<((e: TickEvent) => void) | null>(null);
  const [recordBars, setRecordBars] = useState(16);
  const [tailSeconds, setTailSeconds] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingStatus, setRecordingStatus] = useState('');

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

  const startPlayback = useCallback(async (scheduledStartTime?: number) => {
    await audioEngine.start();
    const ctx = audioEngine.getContext();
    if (ctx) loopClock.setContext(ctx);
    loopClock.bpm       = transport.bpm;
    loopClock.loopBeats = transport.loopBeats;
    loopClock.beatsPerBar = Math.max(1, transport.timeSignature[0] ?? 4);
    audioEngine.syncPatch(usePatchStore.getState().patch);
    if (!loopClock.isPlaying) loopClock.play(0, scheduledStartTime);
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
  }, [transport.bpm, transport.loopBeats, transport.timeSignature, setPlaying]);

  const handlePlay = useCallback(async () => {
    if (isPlaying) return;
    await startPlayback();
  }, [isPlaying, startPlayback]);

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

  const handleRecordMaster = useCallback(async () => {
    if (isRecording) return;
    setIsRecording(true);
    setRecordingStatus('arming');

    try {
      const wasPlaying = loopClock.isPlaying;
      await audioEngine.start();
      const ctx = audioEngine.getContext();
      if (!ctx) throw new Error('Audio engine did not start');

      const beatsPerBar = Math.max(1, transport.timeSignature[0] ?? 4);
      const beatInBar = loopClock.currentBeat % beatsPerBar;
      const beatsUntilBar = beatInBar < 0.05 ? beatsPerBar : beatsPerBar - beatInBar;
      const bars = Math.max(1, Math.round(recordBars));
      const tail = Math.max(0, tailSeconds);
      const startAtTime = wasPlaying
        ? ctx.currentTime + beatsUntilBar * 60 / transport.bpm
        : ctx.currentTime + 0.1;
      await startPlayback(wasPlaying ? undefined : startAtTime);

      setRecordingStatus(`recording ${bars} bars${tail > 0 ? ` + ${tail.toFixed(1)}s tail` : ''}`);
      const result = await audioEngine.recordMasterLoop({
        bars,
        bpm: transport.bpm,
        beatsPerBar,
        startAtTime,
        tailSeconds: tail,
        fileStem: patchName,
      });

      downloadBlob(result.fileName, result.blob);
      const peakDb = result.peak > 0 ? 20 * Math.log10(result.peak) : -Infinity;
      setRecordingStatus(`saved ${result.fileName} | peak ${Number.isFinite(peakDb) ? peakDb.toFixed(1) : '-inf'} dBFS | clips ${result.clippedSamples}`);
    } catch (err) {
      setRecordingStatus(`record failed: ${(err as Error).message}`);
    } finally {
      setIsRecording(false);
    }
  }, [isRecording, patchName, recordBars, startPlayback, tailSeconds, transport.bpm, transport.timeSignature]);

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

      {/* Master WAV recording */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
        <label style={{ fontSize: 11, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Bars</label>
        <input
          type="number"
          value={recordBars}
          min={1}
          max={64}
          step={1}
          disabled={isRecording}
          onChange={(e) => setRecordBars(Math.max(1, Math.min(64, parseInt(e.target.value, 10) || 16)))}
          style={{
            width:        42,
            background:   'var(--surface-2)',
            border:       '1px solid var(--border)',
            borderRadius: 3,
            color:        'var(--text)',
            padding:      '3px 6px',
            fontSize:     12,
            textAlign:    'center',
          }}
        />
        <label style={{ fontSize: 11, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Tail</label>
        <input
          type="number"
          value={tailSeconds}
          min={0}
          max={30}
          step={0.5}
          disabled={isRecording}
          onChange={(e) => setTailSeconds(Math.max(0, Math.min(30, parseFloat(e.target.value) || 0)))}
          style={{
            width:        46,
            background:   'var(--surface-2)',
            border:       '1px solid var(--border)',
            borderRadius: 3,
            color:        'var(--text)',
            padding:      '3px 6px',
            fontSize:     12,
            textAlign:    'center',
          }}
        />
        <button
          onClick={handleRecordMaster}
          disabled={isRecording}
          title="Record master WAV from the next bar boundary"
          style={{
            background:   isRecording ? 'var(--warn)' : 'none',
            border:       '1px solid var(--accent-2)',
            borderRadius: 4,
            color:        isRecording ? '#111' : 'var(--accent-2)',
            padding:      '4px 10px',
            fontSize:     11,
            fontWeight:   700,
            cursor:       isRecording ? 'default' : 'pointer',
            whiteSpace:   'nowrap',
          }}
        >
          {isRecording ? 'Recording' : 'Record WAV'}
        </button>
        {recordingStatus && (
          <span style={{ maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 10, color: 'var(--text-dim)' }}>
            {recordingStatus}
          </span>
        )}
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

function downloadBlob(fileName: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}
