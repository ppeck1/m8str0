// ============================================================================
// COMPOSITEPANEL.TSX — Mounts CompositeRenderer on its canvas
// Phase 3: shows webcam / face analyser permission status
// ============================================================================

import { useEffect, useRef } from 'react';
import { visualEngine } from '../../../engine/visual/VisualEngine';
import { useEngineStore } from '../../../store/engine.store';

interface Props { width?: number; height?: number; }

const WEBCAM_LABELS: Record<string, string> = {
  inactive:   '',
  requesting: '● Requesting camera…',
  active:     '● Camera active',
  denied:     '⚠ Camera denied',
  error:      '⚠ Camera error',
};

const WEBCAM_COLORS: Record<string, string> = {
  inactive:   'transparent',
  requesting: '#f59e0b',
  active:     '#22c55e',
  denied:     '#ef4444',
  error:      '#ef4444',
};

const FACE_LABELS: Record<string, string> = {
  idle:    '',
  loading: '⟳ Loading MediaPipe…',
  ready:   '',
  running: '◈ Face tracking',
  error:   '⚠ MediaPipe error',
};

export function CompositePanel({ width = 400, height = 300 }: Props) {
  const canvasRef   = useRef<HTMLCanvasElement>(null);
  const webcamState = useEngineStore((s) => s.webcamState);
  const faceState   = useEngineStore((s) => s.faceState);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    visualEngine.registerCanvas('composite', canvas);
    return () => { visualEngine.unregisterCanvas('composite'); };
  }, []);

  const webcamLabel = WEBCAM_LABELS[webcamState] ?? '';
  const webcamColor = WEBCAM_COLORS[webcamState] ?? 'transparent';
  const faceLabel   = FACE_LABELS[faceState] ?? '';

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        style={{ width: '100%', height: '100%', display: 'block', borderRadius: 4 }}
      />

      {/* Status badges — only shown when relevant */}
      {(webcamLabel || faceLabel) && (
        <div style={{
          position:   'absolute',
          bottom:     8,
          left:       8,
          display:    'flex',
          flexDirection: 'column',
          gap:        4,
          pointerEvents: 'none',
        }}>
          {webcamLabel && (
            <span style={{
              fontSize:     11,
              fontWeight:   600,
              color:        webcamColor,
              background:   'rgba(0,0,0,0.55)',
              padding:      '2px 8px',
              borderRadius: 10,
              backdropFilter: 'blur(4px)',
            }}>
              {webcamLabel}
            </span>
          )}
          {faceLabel && (
            <span style={{
              fontSize:     11,
              fontWeight:   600,
              color:        '#e879f9',
              background:   'rgba(0,0,0,0.55)',
              padding:      '2px 8px',
              borderRadius: 10,
              backdropFilter: 'blur(4px)',
            }}>
              {faceLabel}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
