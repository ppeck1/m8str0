// ============================================================================
// AUTOSAVE.TS — Debounced 30s autosave, dirty flag management
// ============================================================================

import { db } from './db';
import type { PatchJSON } from '../types/patch';
import { normalizePatch } from './patchSchema';

let timer: ReturnType<typeof setTimeout> | null = null;
const AUTOSAVE_DELAY_MS = 30_000;  // 30 seconds after last mutation

export function scheduleAutosave(patch: PatchJSON, onSaved?: () => void): void {
  if (timer !== null) clearTimeout(timer);
  timer = setTimeout(async () => {
    timer = null;
    await savePatch(patch);
    onSaved?.();
  }, AUTOSAVE_DELAY_MS);
}

export function cancelAutosave(): void {
  if (timer !== null) { clearTimeout(timer); timer = null; }
}

export async function savePatch(patch: PatchJSON): Promise<void> {
  await db.patches.put({
    id:         patch.id,
    name:       patch.name,
    modifiedAt: patch.modifiedAt,
    data:       patch,
  });
}

export async function loadPatch(id: string): Promise<PatchJSON | null> {
  const record = await db.patches.get(id);
  return record?.data ? normalizePatch(record.data) : null;
}

export async function listPatches(): Promise<{ id: string; name: string; modifiedAt: string }[]> {
  const all = await db.patches.orderBy('modifiedAt').reverse().toArray();
  return all.map((r) => ({ id: r.id, name: r.name, modifiedAt: r.modifiedAt }));
}

export async function deletePatch(id: string): Promise<void> {
  await db.patches.delete(id);
}
