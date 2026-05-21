// ============================================================================
// EVENTS.STORE.TS — Event log + branch history
// ============================================================================

import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';
import type { EventLogEntry, BranchSnapshot } from '../types/events';
import type { PatchJSON } from '../types/patch';

const MAX_LOG_ENTRIES = 1000;

interface EventsStore {
  log:       EventLogEntry[];
  branches:  BranchSnapshot[];
  currentBranchId: string | null;

  // Actions
  appendEvent: (action: string, payload: Record<string, unknown>, patchHash: string) => void;
  createBranch:(label: string, patch: PatchJSON) => BranchSnapshot;
  clearLog:   () => void;
}

export const useEventsStore = create<EventsStore>()((set, get) => ({
  log:      [],
  branches: [],
  currentBranchId: null,

  appendEvent: (action, payload, patchHash) => set((s) => {
    const entry: EventLogEntry = {
      id:         uuidv4(),
      ts:         performance.now() / 1000,
      wall:       new Date().toISOString(),
      action,
      payload,
      patchHash,
    };
    const log = [...s.log, entry];
    // Trim to cap
    return { log: log.length > MAX_LOG_ENTRIES ? log.slice(-MAX_LOG_ENTRIES) : log };
  }),

  createBranch: (label, patch) => {
    const { log } = get();
    const parentId = get().currentBranchId;
    const snap: BranchSnapshot = {
      id:         uuidv4(),
      parentId,
      label,
      createdAt:  new Date().toISOString(),
      patch:      structuredClone(patch),
      eventCount: log.length,
    };
    set((s) => ({
      branches:        [...s.branches, snap],
      currentBranchId: snap.id,
    }));
    return snap;
  },

  clearLog: () => set({ log: [] }),
}));
