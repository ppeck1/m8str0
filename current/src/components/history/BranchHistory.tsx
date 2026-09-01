// ============================================================================
// BRANCHHISTORY.TSX — Visual branch tree, revert button
// ============================================================================

import { useEventsStore } from '../../store/events.store';
import { usePatchStore } from '../../store/patch.store';
import { revertToBranch } from '../../persistence/history';
import { normalizePatch } from '../../persistence/patchSchema';

export function BranchHistory() {
  const branches       = useEventsStore((s) => s.branches);
  const currentBranchId = useEventsStore((s) => s.currentBranchId);
  const loadPatch      = usePatchStore((s) => s.loadPatch);

  const handleRevert = async (branchId: string) => {
    const patch = await revertToBranch(branchId);
    if (patch) {
      loadPatch(normalizePatch(patch));
    }
  };

  if (branches.length === 0) {
    return (
      <div style={{ padding: 12, fontSize: 11, color: 'var(--text-dim)', textAlign: 'center' }}>
        No saved branches yet.<br />Click "Save Branch" to create a checkpoint.
      </div>
    );
  }

  return (
    <div style={{ overflowY: 'auto', flex: 1 }}>
      {branches.map((b) => {
        const isCurrent = b.id === currentBranchId;
        return (
          <div
            key={b.id}
            style={{
              display:      'flex',
              alignItems:   'center',
              gap:          8,
              padding:      '6px 12px',
              borderBottom: '1px solid var(--border)',
              background:   isCurrent ? 'rgba(124,92,191,0.1)' : 'none',
            }}
          >
            <span style={{ fontSize: 11, color: isCurrent ? 'var(--accent-1)' : 'var(--text)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {isCurrent ? '● ' : '○ '}{b.label}
            </span>
            <span style={{ fontSize: 10, color: 'var(--text-dim)', flexShrink: 0 }}>
              {b.createdAt.slice(11, 16)}
            </span>
            {!isCurrent && (
              <button
                onClick={() => handleRevert(b.id)}
                style={{
                  background:   'none',
                  border:       '1px solid var(--accent-1)',
                  borderRadius: 3,
                  color:        'var(--accent-1)',
                  fontSize:     10,
                  padding:      '1px 6px',
                  cursor:       'pointer',
                }}
              >
                Revert
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
