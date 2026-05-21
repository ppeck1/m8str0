// ============================================================================
// CONTROLEDGE.TSX — Animated dashed edge for control.scalar CV signals
// ============================================================================

import { memo } from 'react';
import { getBezierPath, type EdgeProps } from '@xyflow/react';

export const ControlEdge = memo(({
  id, sourceX, sourceY, targetX, targetY,
  sourcePosition, targetPosition, data, markerEnd
}: EdgeProps) => {
  const [edgePath] = getBezierPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition });
  const isFlipped = (data as Record<string, unknown>)?.polarity === -1;

  return (
    <g>
      <path
        id={id}
        d={edgePath}
        stroke={isFlipped ? '#ff4444' : '#4a9eff'}
        strokeWidth={1.5}
        strokeDasharray="6 3"
        fill="none"
        markerEnd={markerEnd}
        style={{ opacity: 0.8 }}
      >
        <animate attributeName="stroke-dashoffset" values="0;-18" dur="0.6s" repeatCount="indefinite" />
      </path>
    </g>
  );
});

ControlEdge.displayName = 'ControlEdge';
