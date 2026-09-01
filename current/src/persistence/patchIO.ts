// ============================================================================
// PATCHIO.TS — Export/import .m8patch JSON files
// ============================================================================

import type { PatchJSON } from '../types/patch';
import { normalizePatch } from './patchSchema';

export function exportPatch(patch: PatchJSON): void {
  const json     = JSON.stringify(patch, null, 2);
  const blob     = new Blob([json], { type: 'application/json' });
  const url      = URL.createObjectURL(blob);
  const a        = document.createElement('a');
  a.href         = url;
  a.download     = `${patch.name.replace(/\s+/g, '_')}.m8patch`;
  a.click();
  URL.revokeObjectURL(url);
}

export function importPatch(): Promise<PatchJSON> {
  return new Promise((resolve, reject) => {
    const input    = document.createElement('input');
    input.type     = 'file';
    input.accept   = '.m8patch,.json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) { reject(new Error('No file selected')); return; }
      try {
        const text = await file.text();
        resolve(normalizePatch(JSON.parse(text)));
      } catch (err) {
        reject(err);
      }
    };
    input.click();
  });
}
