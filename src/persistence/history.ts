// ============================================================================
// HISTORY.TS — Branch snapshots, revert tree
// ============================================================================

import { db } from './db';
import type { BranchSnapshot } from '../types/events';
import type { PatchJSON } from '../types/patch';

export async function saveBranch(snap: BranchSnapshot): Promise<void> {
  await db.branches.put(snap);
}

export async function listBranches(): Promise<BranchSnapshot[]> {
  return db.branches.orderBy('createdAt').reverse().toArray();
}

export async function getBranch(id: string): Promise<BranchSnapshot | null> {
  return (await db.branches.get(id)) ?? null;
}

export async function deleteBranch(id: string): Promise<void> {
  await db.branches.delete(id);
}

/** Revert to a specific branch snapshot: returns the patch copy */
export async function revertToBranch(branchId: string): Promise<PatchJSON | null> {
  const snap = await getBranch(branchId);
  return snap?.patch ?? null;
}
