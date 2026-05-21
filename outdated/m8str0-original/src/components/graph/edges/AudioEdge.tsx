// ============================================================================
// AUDIOEDGE.TSX — Solid line for audio.signal connections
// ============================================================================

import { memo } from 'react';
import { getBezierPath, type EdgeProps } from '@xyflow/react';

export const AudioEdge = memo(({
  id, sourceX, sourceY, targetX, targetY,
  sourcePosition, targetPosition, markerEnd
}: EdgeProps) => {
  const [edgePath] = getBezierPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition });

  return (
    <g>
      <path
        id={id}
        d={edgePath}
        stroke="#ff8e53"
        strokeWidth={2}
        fill="none"
        markerEnd={markerEnd}
        style={{ opacity: 0.9 }}
      />
    </g>
  );
});

AudioEdge.displayName = 'AudioEdge';
