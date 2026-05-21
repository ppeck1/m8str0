// ============================================================================
// WAVEFORMPANEL.TSX — WebGL oscilloscope (upgraded from Canvas2D)
// ============================================================================

import { useEffect, useRef } from 'react';
import { visualEngine } from '../../../engine/visual/VisualEngine';

interface Props { nodeId?: string; width?: number; height?: number; }

export function WaveformPanel({ width = 400, height = 150 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    visualEngine.registerCanvas('waveform', canvas);
    visualEngine.start();
    return () => { visualEngine.unregisterCanvas('waveform'); };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      style={{ width: '100%', height: '100%', display: 'block', borderRadius: 4 }}
    />
  );
}
