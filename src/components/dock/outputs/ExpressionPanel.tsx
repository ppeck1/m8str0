// ============================================================================
// EXPRESSIONPANEL.TSX — Mounts ExpressionRenderer on its canvas
// ============================================================================

import { useEffect, useRef } from 'react';
import { visualEngine } from '../../../engine/visual/VisualEngine';

interface Props { width?: number; height?: number; }

export function ExpressionPanel({ width = 400, height = 300 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    visualEngine.registerCanvas('expression', canvas);
    visualEngine.start();
    return () => { visualEngine.unregisterCanvas('expression'); };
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
